export type Account = {
  email: string;
  name: string;
  greenhouseId: number;
  passwordHash: string;
};

/** Sample farmers. The passwords are ranchu-tank and north-bed. Hashes are SHA-256. */
export const ACCOUNTS: Account[] = [
  {
    email: "marina@aquahydro.app",
    name: "Marina",
    greenhouseId: 1,
    passwordHash: "8ca7207e70c86e966b529132d3ea03240b668b1865ca64390e4a7dc35eef2a0d",
  },
  {
    email: "arman@aquahydro.app",
    name: "Arman",
    greenhouseId: 2,
    passwordHash: "a19d28c31f5127a9264ee39f74ec79ab729c3087d940828549f54a766d85ada6",
  },
];

export async function passwordHash(password: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
  return [...new Uint8Array(buf)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function passwordMatches(password: string, hash: string) {
  const next = await passwordHash(password);
  if (next.length !== hash.length) return false;
  let diff = 0;
  for (let i = 0; i < next.length; i += 1) diff |= next.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

export async function accountFor(email: string, password: string) {
  const found = ACCOUNTS.find((account) => account.email === email.trim().toLowerCase());
  if (!found) return null;
  return (await passwordMatches(password, found.passwordHash)) ? found : null;
}
