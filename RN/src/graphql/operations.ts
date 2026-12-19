export const MATCH_FIELDS = `
  id
  roomCode
  status
  board
  turn
  chainFrom
  winner
  ply
  jadeCaptured
  lapisCaptured
  lastMove { from to over type }
  live {
    title
    detail
    turn
    jadeLeft
    lapisLeft
    lastMoveLabel
    connection
    updatedAt
  }
`;

export const CREATE_MATCH = `
  mutation CreateMatch {
    createMatch { ${MATCH_FIELDS} }
  }
`;

export const JOIN_MATCH = `
  mutation JoinMatch($roomCode: String!) {
    joinMatch(roomCode: $roomCode) { ${MATCH_FIELDS} }
  }
`;

export const APPLY_MOVE = `
  mutation ApplyMove($matchId: ID!, $from: String!, $to: String!) {
    applyMove(matchId: $matchId, from: $from, to: $to) { ${MATCH_FIELDS} }
  }
`;

export const MATCH_UPDATED = `
  subscription MatchUpdated($matchId: ID!) {
    matchUpdated(matchId: $matchId) { ${MATCH_FIELDS} }
  }
`;
