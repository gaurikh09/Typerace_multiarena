import { randomBytes } from 'node:crypto';
import { ApiError } from '../middleware.js';

export class Tournaments {
  constructor(arena) {
    this.arena = arena;
    this.brackets = new Map();
  }

  create(user, mode) {
    const now = Date.now();
    for (const [code, bracket] of this.brackets)
      if (now - bracket.updatedAt > 3600000) this.brackets.delete(code);
    if (
      this.brackets.size >= 200 ||
      [...this.brackets.values()].some(
        (bracket) => bracket.hostId === user.id && !bracket.championId,
      )
    )
      throw new ApiError(
        409,
        'TOURNAMENT_LIMIT',
        'Finish your existing tournament before creating another.',
      );
    const code = randomBytes(3).toString('hex').toUpperCase();
    if (this.brackets.has(code)) return this.create(user, mode);
    const bracket = {
      code,
      hostId: user.id,
      mode,
      updatedAt: now,
      players: [],
      championId: null,
      matches: ['semi-1', 'semi-2', 'final'].map((id) => ({
        id,
        playerIds: [],
        room: null,
        winnerId: null,
      })),
    };
    this.brackets.set(code, bracket);
    return this.join(bracket, user);
  }

  get(code) {
    const bracket = this.brackets.get(code.toUpperCase());
    if (!bracket) throw new ApiError(404, 'TOURNAMENT_NOT_FOUND', 'Tournament not found.');
    return bracket;
  }

  join(bracket, user) {
    if (bracket.players.some(({ id }) => id === user.id)) return this.snapshot(bracket, user.id);
    if (bracket.players.length === 4)
      throw new ApiError(409, 'TOURNAMENT_FULL', 'This bracket is full.');
    bracket.players.push({ id: user.id, username: user.username });
    bracket.updatedAt = Date.now();
    if (bracket.players.length === 4) {
      const ids = bracket.players.map(({ id }) => id);
      bracket.matches[0].playerIds = ids.slice(0, 2);
      bracket.matches[1].playerIds = ids.slice(2);
    }
    return this.snapshot(bracket, user.id);
  }

  snapshot(bracket, viewer) {
    return {
      code: bracket.code,
      mode: bracket.mode,
      players: bracket.players,
      championId: bracket.championId,
      matches: bracket.matches.map(({ id, playerIds, room, winnerId }) => ({
        id,
        playerIds,
        winnerId,
        canEnter: playerIds.length === 2 && playerIds.includes(viewer) && !winnerId,
        status: winnerId ? 'FINISHED' : room?.status || 'WAITING',
      })),
    };
  }

  async enter(bracket, matchId, user) {
    const match = bracket.matches.find(({ id }) => id === matchId);
    if (
      !match ||
      match.playerIds.length !== 2 ||
      !match.playerIds.includes(user.id) ||
      match.winnerId
    )
      throw new ApiError(403, 'FORBIDDEN', 'This match is only open to its two racers.');
    if (match.room && !this.arena.rooms.has(match.room.code)) match.room = null;
    if (!match.room) {
      match.preparing ??= this.arena.create(user, {
        mode: bracket.mode,
        type: 'TOURNAMENT',
        maxPlayers: 2,
      });
      try {
        const room = await match.preparing;
        room.tournament = { code: bracket.code, matchId, playerIds: match.playerIds };
        match.room = room;
      } finally {
        match.preparing = null;
      }
    }
    bracket.updatedAt = Date.now();
    return { code: match.room.code };
  }

  complete(room) {
    const bracket = this.brackets.get(room.tournament.code);
    const match = bracket?.matches.find(({ id }) => id === room.tournament.matchId);
    if (!match || match.room !== room) return;
    bracket.updatedAt = Date.now();
    const winner = room.results.find(({ dnf, flagged }) => !dnf && !flagged);
    match.room = null;
    if (!winner) return;
    match.winnerId = winner.userId;
    if (match.id === 'final') bracket.championId = winner.userId;
    else {
      const finalists = bracket.matches.slice(0, 2).map(({ winnerId }) => winnerId);
      if (finalists.every(Boolean)) bracket.matches[2].playerIds = finalists;
    }
  }
}
