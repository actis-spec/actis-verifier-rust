export function createVerifier(): { verify: (token: string) => Promise<{ org_id: string } | null> } {
  return {
    verify: async (_token: string) => ({ org_id: "default" }),
  };
}
