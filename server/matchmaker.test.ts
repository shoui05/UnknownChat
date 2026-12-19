import test from 'node:test';
import assert from 'node:assert/strict';
import type { Server, Socket } from 'socket.io';
import { MatchmakerEngine } from './matchmaker';
import { getAdminReports } from './moderation';

interface RecordedEmit {
  room: string;
  event: string;
  payload: any;
}

class FakeSocket {
  readonly id: string;
  readonly handshake = { headers: { host: 'localhost:3001' } };
  readonly emitted: Array<{ event: string; payload: any }> = [];
  private readonly handlers = new Map<string, Array<(payload?: any) => void>>();

  constructor(id: string) {
    this.id = id;
  }

  on(event: string, handler: (payload?: any) => void): this {
    const list = this.handlers.get(event) || [];
    list.push(handler);
    this.handlers.set(event, list);
    return this;
  }

  emit(event: string, payload?: unknown): boolean {
    this.emitted.push({ event, payload });
    return true;
  }

  trigger(event: string, payload?: unknown): void {
    for (const handler of this.handlers.get(event) || []) {
      handler(payload);
    }
  }
}

function createHarness(disconnectGraceMs?: number) {
  const roomEmits: RecordedEmit[] = [];
  const broadcasts: Array<{ event: string; payload: unknown }> = [];
  const io = {
    to(room: string) {
      return {
        emit(event: string, payload?: unknown) {
          roomEmits.push({ room, event, payload });
        },
      };
    },
    emit(event: string, payload?: unknown) {
      broadcasts.push({ event, payload });
      return true;
    },
  };
  const engine = new MatchmakerEngine(io as unknown as Server, undefined, disconnectGraceMs);
  return { engine, roomEmits, broadcasts };
}

function emitsFor(roomEmits: RecordedEmit[], room: string, event: string): RecordedEmit[] {
  return roomEmits.filter((e) => e.room === room && e.event === event);
}

function connect(
  engine: MatchmakerEngine,
  socket: FakeSocket,
  anonId: string,
  peerId: string,
  extra?: { friendIds?: string[]; blockedIds?: string[] },
): void {
  engine.registerSocket(socket as unknown as Socket);
  socket.trigger('session:init', { anonId, peerId, ...extra });
}

function matchPair(disconnectGraceMs?: number) {
  const harness = createHarness(disconnectGraceMs);
  const { engine } = harness;
  const a = new FakeSocket('sock_a');
  const b = new FakeSocket('sock_b');
  connect(engine, a, 'anon_a', 'peer_a');
  connect(engine, b, 'anon_b', 'peer_b');
  const prefs = {
    languagePref: 'bn' as const,
    mood: 'chill' as const,
    interests: ['music', 'games'],
  };
  a.trigger('queue:join', prefs);
  b.trigger('queue:join', prefs);
  return { ...harness, a, b, prefs };
}

test('queue matches two compatible users with shared interests', (t) => {
  const { engine, roomEmits } = matchPair();
  t.after(() => engine.dispose());

  const matchA = emitsFor(roomEmits, 'sock_a', 'match:found');
  const matchB = emitsFor(roomEmits, 'sock_b', 'match:found');
  assert.equal(matchA.length, 1);
  assert.equal(matchB.length, 1);

  const payloadA = matchA[0].payload as {
    partnerAnonId: string;
    sharedInterests: string[];
    roomId: string;
  };
  assert.equal(payloadA.partnerAnonId, 'anon_b');
  assert.deepEqual(payloadA.sharedInterests, ['music', 'games']);
  assert.ok(payloadA.roomId.startsWith('room_'));
  assert.equal(engine.getStats().activeChats, 1);
  assert.equal(engine.getStats().waitingInQueue, 0);
});

test('friend unlock activates after 10 messages and friend:request accepts both ways', (t) => {
  const { engine, roomEmits, a, b } = matchPair();
  t.after(() => engine.dispose());

  // Advance a fake clock so the per-socket message rate limiter (7 / 6s) never trips.
  const realNow = Date.now;
  let clock = realNow();
  Date.now = () => clock;
  t.after(() => {
    Date.now = realNow;
  });

  for (let i = 0; i < 10; i++) {
    clock += 2000;
    (i % 2 === 0 ? a : b).trigger('chat:message', { text: `hello ${i}` });
  }

  const unlockA = emitsFor(roomEmits, 'sock_a', 'friend:unlock_state').at(-1)?.payload as
    | { unlocked: boolean; totalMessages: number }
    | undefined;
  assert.ok(unlockA);
  assert.equal(unlockA?.unlocked, true);
  assert.equal(unlockA?.totalMessages, 10);

  a.trigger('friend:request');
  b.trigger('friend:request');

  const acceptedA = emitsFor(roomEmits, 'sock_a', 'friend:accepted');
  const acceptedB = emitsFor(roomEmits, 'sock_b', 'friend:accepted');
  assert.equal(acceptedA.length, 1);
  assert.equal(acceptedB.length, 1);
  assert.equal((acceptedA[0].payload as { friendAnonId: string }).friendAnonId, 'anon_b');
  assert.equal((acceptedB[0].payload as { friendAnonId: string }).friendAnonId, 'anon_a');
});

test('chat:next notifies the partner with partner_left but not the initiator', (t) => {
  const { engine, roomEmits, a } = matchPair();
  t.after(() => engine.dispose());

  a.trigger('chat:next');

  assert.equal(emitsFor(roomEmits, 'sock_a', 'chat:ended').length, 0);
  const endedB = emitsFor(roomEmits, 'sock_b', 'chat:ended');
  assert.equal(endedB.length, 1);
  assert.equal((endedB[0].payload as { reason: string }).reason, 'partner_left');
  assert.equal(engine.getStats().activeChats, 0);
});

test('invite:send is rejected for non-friends and accepted invite creates a friend room', (t) => {
  const { engine, roomEmits } = createHarness();
  t.after(() => engine.dispose());
  const a = new FakeSocket('inv_sock_a');
  const b = new FakeSocket('inv_sock_b');
  connect(engine, a, 'inv_anon_a', 'inv_peer_a');
  connect(engine, b, 'inv_anon_b', 'inv_peer_b');

  a.trigger('invite:send', { toAnonId: 'inv_anon_b' });
  const rejected = a.emitted.filter((e) => e.event === 'invite:status');
  assert.equal(rejected.length, 1);
  assert.equal((rejected[0].payload as { status: string }).status, 'unavailable');

  a.trigger('friends:sync', { friendIds: ['inv_anon_b'] });
  b.trigger('friends:sync', { friendIds: ['inv_anon_a'] });
  a.trigger('invite:send', { toAnonId: 'inv_anon_b' });

  const incoming = emitsFor(roomEmits, 'inv_sock_b', 'invite:incoming');
  assert.equal(incoming.length, 1);
  const inviteId = (incoming[0].payload as { inviteId: string }).inviteId;
  b.trigger('invite:respond', { inviteId, accept: true });

  const matchA = emitsFor(roomEmits, 'inv_sock_a', 'match:found');
  const matchB = emitsFor(roomEmits, 'inv_sock_b', 'match:found');
  assert.equal(matchA.length, 1);
  assert.equal(matchB.length, 1);
  assert.equal((matchA[0].payload as { isFriendMatch: boolean }).isFriendMatch, true);
});

test('chat:report records a moderation report and ends the room for the reporter', (t) => {
  const { engine, roomEmits, a, b } = matchPair();
  t.after(() => engine.dispose());

  a.trigger('chat:message', { text: 'hello there' });
  b.trigger('chat:report', { reason: 'harassment', details: 'mean words', alsoBlock: true });

  const endedReporter = emitsFor(roomEmits, 'sock_b', 'chat:ended');
  assert.equal(endedReporter.length, 1);
  assert.equal((endedReporter[0].payload as { reason: string }).reason, 'reported');

  const report = getAdminReports().find((r) => r.reporterAnonId === 'anon_b');
  assert.ok(report);
  assert.equal(report?.reportedAnonId, 'anon_a');
  assert.equal(report?.last50Messages.length, 1);
  assert.equal(engine.getStats().activeChats, 0);
});

test('a refreshed tab can resume its active chat during the disconnect grace period', (t) => {
  const { engine, roomEmits, a } = matchPair();
  t.after(() => engine.dispose());

  a.trigger('chat:message', { text: 'hello there' });
  const roomId = (emitsFor(roomEmits, 'sock_a', 'match:found')[0].payload as { roomId: string })
    .roomId;

  // Tab refreshes: the old socket disconnects and a new socket connects with the same ids
  a.trigger('disconnect');
  const a2 = new FakeSocket('sock_a2');
  connect(engine, a2, 'anon_a', 'peer_a');
  a2.trigger('chat:resume', { roomId });

  const resumed = a2.emitted.find((e) => e.event === 'chat:resumed')?.payload as
    | {
        matchInfo: { roomId: string; partnerAnonId: string };
        messages: Array<{ text: string }>;
        unlockState: { totalMessages: number };
      }
    | undefined;
  assert.ok(resumed);
  assert.equal(resumed?.matchInfo.roomId, roomId);
  assert.equal(resumed?.matchInfo.partnerAnonId, 'anon_b');
  assert.equal(resumed?.messages.length, 1);
  assert.equal(resumed?.messages[0].text, 'hello there');
  assert.equal(resumed?.unlockState.totalMessages, 1);

  // The partner is not kicked while the tab reloads
  assert.equal(emitsFor(roomEmits, 'sock_b', 'chat:ended').length, 0);

  // Chat keeps working on the resumed socket
  a2.trigger('chat:message', { text: 'i am back' });
  assert.equal(emitsFor(roomEmits, 'sock_b', 'chat:message').length, 2);
});

test('room ends with disconnected after the grace period if the tab does not return', async (t) => {
  const { engine, roomEmits, a } = matchPair(30);
  t.after(() => engine.dispose());

  a.trigger('disconnect');
  assert.equal(emitsFor(roomEmits, 'sock_b', 'chat:ended').length, 0);

  await new Promise((resolve) => setTimeout(resolve, 90));

  const ended = emitsFor(roomEmits, 'sock_b', 'chat:ended');
  assert.equal(ended.length, 1);
  assert.equal((ended[0].payload as { reason: string }).reason, 'disconnected');
  assert.equal(engine.getStats().activeChats, 0);
});

test('changing a reaction replaces the previous emoji for that user', (t) => {
  const { engine, roomEmits, a, b } = matchPair();
  t.after(() => engine.dispose());

  a.trigger('chat:message', { text: 'react to me' });
  const sent = emitsFor(roomEmits, 'sock_a', 'chat:message').at(-1)?.payload as {
    id: string;
  };

  a.trigger('chat:react', { messageId: sent.id, emoji: '❤️' });
  a.trigger('chat:react', { messageId: sent.id, emoji: '😂' });

  const afterChange = emitsFor(roomEmits, 'sock_a', 'chat:message_update').at(-1)?.payload as {
    reactions: Record<string, string[]>;
  };
  assert.deepEqual(Object.keys(afterChange.reactions), ['😂']);
  assert.deepEqual(afterChange.reactions['😂'], ['peer_a']);

  // Partner reacts with a different emoji — both users' reactions coexist.
  b.trigger('chat:react', { messageId: sent.id, emoji: '❤️' });
  const afterPartner = emitsFor(roomEmits, 'sock_a', 'chat:message_update').at(-1)?.payload as {
    reactions: Record<string, string[]>;
  };
  assert.deepEqual(afterPartner.reactions['😂'], ['peer_a']);
  assert.deepEqual(afterPartner.reactions['❤️'], ['peer_b']);

  // Tapping the same emoji again removes the user's reaction.
  a.trigger('chat:react', { messageId: sent.id, emoji: '😂' });
  const afterRemove = emitsFor(roomEmits, 'sock_a', 'chat:message_update').at(-1)?.payload as {
    reactions: Record<string, string[]>;
  };
  assert.equal(afterRemove.reactions['😂'], undefined);
  assert.deepEqual(afterRemove.reactions['❤️'], ['peer_b']);
});

test('Bangladesh-only users only match other Bangladesh-only users', (t) => {
  const { engine, roomEmits } = createHarness();
  t.after(() => engine.dispose());
  const a = new FakeSocket('sock_bd_a');
  const b = new FakeSocket('sock_ww_b');
  const c = new FakeSocket('sock_bd_c');
  connect(engine, a, 'bd_anon_a', 'bd_peer_a');
  connect(engine, b, 'ww_anon_b', 'ww_peer_b');
  connect(engine, c, 'bd_anon_c', 'bd_peer_c');

  a.trigger('queue:join', {
    languagePref: 'any',
    mood: 'chill',
    interests: [],
    regionPref: 'bd',
  });
  b.trigger('queue:join', {
    languagePref: 'any',
    mood: 'chill',
    interests: [],
    regionPref: 'worldwide',
  });
  assert.equal(emitsFor(roomEmits, 'sock_bd_a', 'match:found').length, 0);
  assert.equal(emitsFor(roomEmits, 'sock_ww_b', 'match:found').length, 0);
  assert.equal(engine.getStats().waitingInQueue, 2);

  c.trigger('queue:join', {
    languagePref: 'any',
    mood: 'chill',
    interests: [],
    regionPref: 'bd',
  });
  assert.equal(emitsFor(roomEmits, 'sock_bd_a', 'match:found').length, 1);
  assert.equal(emitsFor(roomEmits, 'sock_bd_c', 'match:found').length, 1);
  assert.equal(emitsFor(roomEmits, 'sock_ww_b', 'match:found').length, 0);
});

test('chat:talk_again re-pairs both users only after both tap within the window', (t) => {
  const { engine, roomEmits, a, b } = matchPair();
  t.after(() => engine.dispose());

  a.trigger('chat:next');
  assert.equal(emitsFor(roomEmits, 'sock_b', 'chat:ended').length, 1);

  a.trigger('chat:talk_again');
  const waitingA = emitsFor(roomEmits, 'sock_a', 'chat:talk_again_status').at(-1)?.payload as {
    status: string;
  };
  assert.equal(waitingA.status, 'waiting');
  assert.equal(emitsFor(roomEmits, 'sock_a', 'match:found').length, 1);

  b.trigger('chat:talk_again');
  const matchedB = emitsFor(roomEmits, 'sock_b', 'chat:talk_again_status').at(-1)?.payload as {
    status: string;
  };
  assert.equal(matchedB.status, 'matched');
  assert.equal(emitsFor(roomEmits, 'sock_a', 'match:found').length, 2);
  assert.equal(emitsFor(roomEmits, 'sock_b', 'match:found').length, 2);
  assert.equal(engine.getStats().activeChats, 1);
});
