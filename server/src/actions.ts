import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { eq } from "drizzle-orm";
import * as schema from "./schema";

const ingredient = z.object({
  name: z.string().trim().min(1).max(80),
  qty: z.number().positive().max(100000),
  unit: z.string().trim().min(1).max(20),
  category: z.string().trim().min(1).max(40),
});
const recipe = z.object({
  id: z.string().min(1).max(60),
  name: z.string().trim().min(1).max(100),
  category: z.string().trim().min(1).max(40),
  timeMin: z.number().int().min(1).max(600),
  servings: z.number().int().min(1).max(50),
  costCents: z.number().int().min(0).max(10000000),
  tags: z.array(z.string().trim().min(1).max(40)).max(10),
  favorite: z.boolean(),
  ingredients: z.array(ingredient).max(40),
  steps: z.string().trim().max(3000),
});
const slot = z.object({
  day: z.number().int().min(0).max(6),
  meal: z.enum(["cafe", "almoco", "lanche", "jantar"]),
  recipeId: z.string().max(60).nullable(),
  freeText: z.string().max(120),
});
const shoppingItem = z.object({
  id: z.string().min(1).max(60),
  name: z.string().trim().min(1).max(80),
  qty: z.number().positive().max(100000),
  unit: z.string().trim().min(1).max(20),
  category: z.string().trim().min(1).max(40),
  checked: z.boolean(),
  priceCents: z.number().int().min(0).max(10000000).nullable(),
  manual: z.boolean(),
});
const pantryItem = z.object({
  id: z.string().min(1).max(60),
  name: z.string().trim().min(1).max(80),
  qty: z.number().min(0).max(100000),
  unit: z.string().trim().min(1).max(20),
  category: z.string().trim().min(1).max(40),
  expiry: z.string().max(10),
});
export const stateSchema = z.object({
  settings: z.object({
    familyName: z.string().max(80),
    city: z.string().max(80),
    theme: z.string().max(30),
    publicBaseUrl: z.string().max(500),
    people: z.number().int().min(1).max(30),
    budgetCents: z.number().int().min(0).max(10000000),
    leftovers: z.array(z.string().max(200)).max(50),
  }),
  recipes: z.array(recipe).max(300),
  slots: z.array(slot).max(28),
  shopping: z.array(shoppingItem).max(500),
  pantry: z.array(pantryItem).max(500),
});
export type AppState = z.infer<typeof stateSchema>;

type Ing = z.infer<typeof ingredient>;
const ing = (name: string, qty: number, unit: string, category: string): Ing => ({ name, qty, unit, category });
const H = "Hortifrúti", A = "Açougue e peixaria", L = "Laticínios e ovos", M = "Mercearia", P = "Padaria", C = "Congelados";

function demoState(): AppState {
  const recipes: AppState["recipes"] = [
    { id: "r1", name: "Tapioca de queijo com banana", category: "Café da manhã", timeMin: 10, servings: 2, costCents: 900, tags: ["sem glúten", "rápido"], favorite: true, steps: "Espalhe a goma na frigideira quente, vire, recheie com queijo e banana em rodelas e dobre.", ingredients: [ing("Goma de tapioca", 200, "g", M), ing("Queijo muçarela", 100, "g", L), ing("Banana", 2, "un", H)] },
    { id: "r2", name: "Cuscuz nordestino com ovo mexido", category: "Café da manhã", timeMin: 15, servings: 2, costCents: 700, tags: ["econômico"], favorite: false, steps: "Hidrate o flocão, cozinhe no vapor por 10 min e sirva com ovos mexidos e manteiga.", ingredients: [ing("Flocão de milho", 200, "g", M), ing("Ovos", 4, "un", L), ing("Manteiga", 30, "g", L)] },
    { id: "r3", name: "Vitamina de mamão com aveia", category: "Café da manhã", timeMin: 5, servings: 2, costCents: 800, tags: ["rápido", "vegetariano"], favorite: false, steps: "Bata tudo no liquidificador até ficar cremoso e sirva gelado.", ingredients: [ing("Mamão", 1, "un", H), ing("Leite", 400, "ml", L), ing("Aveia", 60, "g", M), ing("Mel", 2, "colheres", M)] },
    { id: "r4", name: "Pão de queijo de frigideira", category: "Café da manhã", timeMin: 12, servings: 2, costCents: 1000, tags: ["sem glúten"], favorite: false, steps: "Misture polvilho, ovo e queijo, despeje na frigideira untada e doure dos dois lados.", ingredients: [ing("Polvilho azedo", 150, "g", M), ing("Ovos", 2, "un", L), ing("Queijo parmesão ralado", 60, "g", L)] },
    { id: "r5", name: "Arroz, feijão preto e frango grelhado", category: "Almoço", timeMin: 45, servings: 4, costCents: 3200, tags: ["clássico", "marmita"], favorite: true, steps: "Cozinhe o feijão temperado, grelhe o frango marinado no alho e limão e sirva com arroz soltinho e couve refogada.", ingredients: [ing("Arroz branco", 400, "g", M), ing("Feijão preto", 400, "g", M), ing("Peito de frango", 700, "g", A), ing("Couve", 1, "maço", H), ing("Alho", 1, "cabeça", H), ing("Limão", 2, "un", H)] },
    { id: "r6", name: "Escondidinho de carne moída com mandioca", category: "Almoço", timeMin: 60, servings: 6, costCents: 4800, tags: ["forno", "família"], favorite: false, steps: "Cozinhe e amasse a mandioca com manteiga. Refogue a carne, monte em camadas com queijo e gratine.", ingredients: [ing("Mandioca", 1200, "g", H), ing("Carne moída", 700, "g", A), ing("Queijo muçarela", 200, "g", L), ing("Cebola", 2, "un", H), ing("Tomate", 3, "un", H)] },
    { id: "r7", name: "Peixe assado com legumes", category: "Almoço", timeMin: 40, servings: 4, costCents: 5200, tags: ["sem lactose"], favorite: false, steps: "Tempere o peixe, disponha sobre batata, cenoura e abobrinha e asse a 200°C por 30 min.", ingredients: [ing("Filé de tilápia", 800, "g", A), ing("Batata", 600, "g", H), ing("Cenoura", 3, "un", H), ing("Abobrinha", 2, "un", H), ing("Limão", 2, "un", H)] },
    { id: "r8", name: "Strogonoff de frango com arroz", category: "Almoço", timeMin: 35, servings: 4, costCents: 3600, tags: ["clássico"], favorite: true, steps: "Doure o frango em cubos, junte molho de tomate e creme de leite e sirva com arroz e batata palha.", ingredients: [ing("Peito de frango", 700, "g", A), ing("Creme de leite", 2, "caixas", M), ing("Molho de tomate", 340, "g", M), ing("Arroz branco", 400, "g", M), ing("Batata palha", 1, "pacote", M)] },
    { id: "r9", name: "Macarrão alho e óleo com brócolis", category: "Almoço", timeMin: 20, servings: 4, costCents: 1900, tags: ["vegetariano", "rápido", "econômico"], favorite: false, steps: "Cozinhe a massa, salteie alho e brócolis no azeite e misture com um pouco da água do cozimento.", ingredients: [ing("Macarrão espaguete", 500, "g", M), ing("Brócolis", 1, "un", H), ing("Alho", 1, "cabeça", H), ing("Azeite", 60, "ml", M)] },
    { id: "r10", name: "Feijoada leve de sábado", category: "Almoço", timeMin: 90, servings: 8, costCents: 6500, tags: ["família", "fim de semana"], favorite: false, steps: "Cozinhe o feijão com paio e carne-seca dessalgada; sirva com arroz, couve, laranja e farofa.", ingredients: [ing("Feijão preto", 800, "g", M), ing("Paio", 400, "g", A), ing("Carne-seca", 500, "g", A), ing("Arroz branco", 600, "g", M), ing("Couve", 2, "maço", H), ing("Laranja", 6, "un", H), ing("Farinha de mandioca", 300, "g", M)] },
    { id: "r11", name: "Sopa de abóbora com gengibre", category: "Jantar", timeMin: 30, servings: 4, costCents: 1700, tags: ["vegetariano", "sem lactose", "econômico"], favorite: false, steps: "Cozinhe abóbora, cebola e gengibre, bata até virar creme e finalize com cheiro-verde.", ingredients: [ing("Abóbora cabotiá", 1000, "g", H), ing("Cebola", 1, "un", H), ing("Gengibre", 30, "g", H), ing("Cheiro-verde", 1, "maço", H)] },
    { id: "r12", name: "Omelete de forno com legumes", category: "Jantar", timeMin: 25, servings: 4, costCents: 1600, tags: ["vegetariano", "econômico", "aproveitamento"], favorite: false, steps: "Bata os ovos, misture legumes picados e queijo e asse até firmar. Ótimo para aproveitar sobras.", ingredients: [ing("Ovos", 8, "un", L), ing("Abobrinha", 1, "un", H), ing("Tomate", 2, "un", H), ing("Queijo muçarela", 100, "g", L)] },
    { id: "r13", name: "Wrap de frango desfiado", category: "Jantar", timeMin: 20, servings: 4, costCents: 2800, tags: ["rápido"], favorite: false, steps: "Recheie as tortilhas com frango desfiado, alface, tomate e molho de iogurte; enrole e doure.", ingredients: [ing("Tortilha de trigo", 8, "un", P), ing("Peito de frango", 500, "g", A), ing("Alface", 1, "pé", H), ing("Tomate", 2, "un", H), ing("Iogurte natural", 170, "g", L)] },
    { id: "r14", name: "Caldo verde com linguiça", category: "Jantar", timeMin: 40, servings: 6, costCents: 2900, tags: ["família"], favorite: true, steps: "Cozinhe batatas e bata; junte linguiça fatiada dourada e couve fatiada fina no final.", ingredients: [ing("Batata", 1000, "g", H), ing("Linguiça calabresa", 400, "g", A), ing("Couve", 1, "maço", H), ing("Cebola", 1, "un", H)] },
    { id: "r15", name: "Pizza caseira de frigideira", category: "Jantar", timeMin: 30, servings: 4, costCents: 2700, tags: ["família", "fim de semana"], favorite: false, steps: "Abra a massa, cubra com molho, queijo e tomate e tampe a frigideira até derreter.", ingredients: [ing("Massa de pizza pronta", 2, "un", P), ing("Molho de tomate", 340, "g", M), ing("Queijo muçarela", 300, "g", L), ing("Tomate", 2, "un", H), ing("Orégano", 1, "pacote", M)] },
    { id: "r16", name: "Bolo de cenoura com cobertura", category: "Lanche", timeMin: 50, servings: 8, costCents: 2200, tags: ["família"], favorite: true, steps: "Bata cenoura, ovos e óleo; misture farinha e açúcar, asse e cubra com calda de chocolate.", ingredients: [ing("Cenoura", 3, "un", H), ing("Farinha de trigo", 300, "g", M), ing("Açúcar", 300, "g", M), ing("Ovos", 4, "un", L), ing("Chocolate em pó", 60, "g", M)] },
    { id: "r17", name: "Salada de frutas com granola", category: "Lanche", timeMin: 10, servings: 4, costCents: 1800, tags: ["vegetariano", "rápido", "sem lactose"], favorite: false, steps: "Pique as frutas, misture com suco de laranja e sirva com granola por cima.", ingredients: [ing("Banana", 2, "un", H), ing("Maçã", 2, "un", H), ing("Mamão", 1, "un", H), ing("Laranja", 3, "un", H), ing("Granola", 120, "g", M)] },
    { id: "r18", name: "Sanduíche natural de atum", category: "Lanche", timeMin: 10, servings: 4, costCents: 2400, tags: ["rápido", "marmita"], favorite: false, steps: "Misture atum, cenoura ralada e maionese; monte no pão de forma com alface.", ingredients: [ing("Pão de forma", 1, "pacote", P), ing("Atum em lata", 2, "latas", M), ing("Cenoura", 1, "un", H), ing("Maionese", 100, "g", M), ing("Alface", 1, "pé", H)] },
    { id: "r19", name: "Iogurte com morango e aveia", category: "Lanche", timeMin: 5, servings: 2, costCents: 1400, tags: ["rápido", "vegetariano"], favorite: false, steps: "Monte em camadas: iogurte, morangos picados e aveia. Sirva gelado.", ingredients: [ing("Iogurte natural", 340, "g", L), ing("Morango", 200, "g", H), ing("Aveia", 40, "g", M)] },
    { id: "r20", name: "Escondidinho de legumes (vegetariano)", category: "Jantar", timeMin: 45, servings: 6, costCents: 3000, tags: ["vegetariano", "forno"], favorite: false, steps: "Purê de batata sobre legumes refogados com molho de tomate; gratine com queijo.", ingredients: [ing("Batata", 1000, "g", H), ing("Abobrinha", 2, "un", H), ing("Cenoura", 2, "un", H), ing("Molho de tomate", 340, "g", M), ing("Queijo muçarela", 150, "g", L)] },
  ];
  const plan: Record<string, string> = {
    "0-cafe": "r2", "0-almoco": "r5", "0-lanche": "r17", "0-jantar": "r11",
    "1-cafe": "r1", "1-almoco": "r8", "1-jantar": "r12",
    "2-cafe": "r3", "2-almoco": "r9", "2-lanche": "r19", "2-jantar": "r14",
    "3-cafe": "r4", "3-almoco": "r6", "3-jantar": "r13",
    "4-cafe": "r2", "4-almoco": "r7", "4-lanche": "r16", "4-jantar": "r15",
    "5-cafe": "r1", "5-almoco": "r10", "5-jantar": "r12",
    "6-almoco": "r5", "6-lanche": "r18", "6-jantar": "r20",
  };
  const meals = ["cafe", "almoco", "lanche", "jantar"] as const;
  const slots: AppState["slots"] = [];
  for (let day = 0; day < 7; day++) for (const meal of meals)
    slots.push({ day, meal, recipeId: plan[`${day}-${meal}`] ?? null, freeText: "" });
  const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  return {
    settings: { familyName: "Família Silva", city: "Montes Claros", theme: "verde", publicBaseUrl: "", people: 4, budgetCents: 45000, leftovers: ["Arroz cozido de ontem (2 xícaras)", "Frango desfiado do almoço"] },
    recipes, slots, shopping: [],
    pantry: [
      { id: "p1", name: "Arroz branco", qty: 1000, unit: "g", category: M, expiry: inDays(60) },
      { id: "p2", name: "Feijão preto", qty: 500, unit: "g", category: M, expiry: inDays(45) },
      { id: "p3", name: "Ovos", qty: 10, unit: "un", category: L, expiry: inDays(5) },
      { id: "p4", name: "Leite", qty: 1000, unit: "ml", category: L, expiry: inDays(3) },
      { id: "p5", name: "Cebola", qty: 4, unit: "un", category: H, expiry: inDays(12) },
      { id: "p6", name: "Alho", qty: 2, unit: "cabeça", category: H, expiry: inDays(20) },
      { id: "p7", name: "Azeite", qty: 250, unit: "ml", category: M, expiry: inDays(90) },
      { id: "p8", name: "Queijo muçarela", qty: 200, unit: "g", category: L, expiry: inDays(6) },
      { id: "p9", name: "Macarrão espaguete", qty: 500, unit: "g", category: M, expiry: inDays(120) },
      { id: "p10", name: "Ervilha congelada", qty: 300, unit: "g", category: C, expiry: inDays(30) },
    ],
  };
}

async function readState(ctx: Ctx): Promise<AppState | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.appState).where(eq(schema.appState.id, 1));
  const row = rows[0];
  if (!row) return null;
  const parsed = stateSchema.safeParse(JSON.parse(row.stateJson));
  return parsed.success ? parsed.data : null;
}
async function writeState(ctx: Ctx, state: AppState) {
  const db = ctx.db<typeof schema>();
  const existing = await db.select().from(schema.appState).where(eq(schema.appState.id, 1));
  if (existing[0]) await db.update(schema.appState).set({ stateJson: JSON.stringify(state), updatedAt: new Date() }).where(eq(schema.appState.id, 1));
  else await db.insert(schema.appState).values({ id: 1, stateJson: JSON.stringify(state) });
  ctx.invalidateQueries();
}

export const Actions = {
  getState: defineAction({
    description: "Lê o estado salvo do cardápio (receitas, semana, compras, despensa e personalização).",
    request: z.object({}),
    response: z.object({ state: stateSchema.nullable() }),
    async handler(ctx) { return { state: await readState(ctx) }; },
  }),
  saveState: defineAction({
    description: "Salva o estado completo do cardápio após qualquer edição.",
    request: z.object({ state: stateSchema }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) { await writeState(ctx, args.state); return { ok: true }; },
  }),
  restoreDemo: defineAction({
    description: "Restaura os dados fictícios de demonstração, substituindo o estado atual.",
    request: z.object({}),
    response: z.object({ state: stateSchema }),
    async handler(ctx) { const s = demoState(); await writeState(ctx, s); return { state: s }; },
  }),
  seedDemo: defineAction({
    description: "Semeia a demonstração apenas se ainda não houver dados salvos.",
    request: z.object({}),
    response: z.object({ seeded: z.boolean() }),
    async handler(ctx) {
      if (await readState(ctx)) return { seeded: false };
      await writeState(ctx, demoState());
      return { seeded: true };
    },
  }),
} satisfies ActionsModule;
