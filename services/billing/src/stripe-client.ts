export function getStripe(): { customers: { create: () => Promise<{ id: string }> }; checkout: { sessions: { create: (opts: unknown) => Promise<{ url: string | null }> } } } {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY not set");
  return {
    customers: {
      create: async () => ({ id: `cus_${Date.now()}` }),
    },
    checkout: {
      sessions: {
        create: async () => ({ url: "https://checkout.stripe.com/session" }),
      },
    },
  } as ReturnType<typeof getStripe>;
}
