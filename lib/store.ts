// Shared types only. All data now lives in MySQL: see database/circle_schema.sql and lib/db.ts
export type Att = { url: string; name: string; type: string };
export type Vis = "public" | "friends" | "selected" | "me";
export type Post = { id: string; userId: string; text: string; files: Att[]; likes: string[]; vis: Vis; allowed: string[]; at: number };
export type Msg = { id: string; from: string; to: string; text: string; files: Att[]; read: boolean; at: number };
