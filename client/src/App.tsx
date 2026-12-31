import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import {
  CalendarDays, BookOpen, ShoppingCart, Package, SlidersHorizontal, Plus, Search,
  Heart, Clock, Users, Wallet, Copy, Printer, Sparkles, Trash2, Pencil, X, Check,
  Minus, ChevronRight, RotateCcw, Link2, MessageCircle, AlertTriangle, ChefHat, Refrigerator,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();

type State = NonNullable<ApiResponse<typeof api, "getState">["state"]>;
type Recipe = State["recipes"][number];
type Slot = State["slots"][number];
type Meal = Slot["meal"];
type Tab = "semana" | "receitas" | "compras" | "despensa" | "personalizar";

const DAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const MEALS: { key: Meal; label: string; cat: string }[] = [
  { key: "cafe", label: "Café da manhã", cat: "Café da manhã" },
  { key: "almoco", label: "Almoço", cat: "Almoço" },
  { key: "lanche", label: "Lanche", cat: "Lanche" },
  { key: "jantar", label: "Jantar", cat: "Jantar" },
];
const RECIPE_CATS = ["Café da manhã", "Almoço", "Lanche", "Jantar"];
const MARKET_CATS = ["Hortifrúti", "Açougue e peixaria", "Laticínios e ovos", "Padaria", "Mercearia", "Congelados", "Bebidas", "Limpeza e casa", "Outros"];
const THEMES: Record<string, { label: string; accent: string; soft: string }> = {
  verde: { label: "Verde-folha", accent: "#1d7a4f", soft: "#e2f0e7" },
  tomate: { label: "Tomate", accent: "#c2410c", soft: "#fdeadd" },
  mostarda: { label: "Mostarda", accent: "#a16207", soft: "#faf0d2" },
  ameixa: { label: "Ameixa", accent: "#7e22ce", soft: "#f1e4fb" },
  oceano: { label: "Oceano", accent: "#0369a1", soft: "#dff0fa" },
  rosa: { label: "Rosa chá", accent: "#be185d", soft: "#fbe4ee" },
};

const uid = () => Math.random().toString(36).slice(2, 10);
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtQty = (q: number) => (Number.isInteger(q) ? String(q) : q.toFixed(1).replace(".", ",").replace(",0", ""));
const parseMoney = (s: string) => Math.round(parseFloat(s.replace(/\./g, "").replace(",", ".")) * 100);

async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove(); return ok;
  }
}

export function App() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const [state, setState] = useState<State | null>(null);
  const [tab, setTab] = useState<Tab>("semana");
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | undefined>(undefined);
  const loaded = useRef(false);

  const save = useMutation({
    mutationFn: (s: State) => api.saveState({ state: s }),
    onError: () => showToast("Não consegui salvar agora. Verifique a conexão e tente de novo."),
  });
  const restore = useMutation({
    mutationFn: () => api.restoreDemo({}),
    onSuccess: (r) => { setState(r.state); queryClient.invalidateQueries({ queryKey: ["state"] }); showToast("Demo restaurada com os dados de exemplo."); },
    onError: () => showToast("Não consegui restaurar a demo."),
  });

  function showToast(msg: string) {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3400);
  }
  function update(next: State, msg?: string) {
    setState(next); save.mutate(next);
    if (msg) showToast(msg);
  }

  useEffect(() => {
    if (loaded.current || !query.data) return;
    loaded.current = true;
    if (query.data.state) {
      let s = query.data.state;
      const params = new URLSearchParams(window.location.search);
      const familia = params.get("familia"), cidade = params.get("cidade"), cor = params.get("cor");
      if (familia || cidade || (cor && THEMES[cor])) {
        s = { ...s, settings: { ...s.settings, familyName: familia ?? s.settings.familyName, city: cidade ?? s.settings.city, theme: cor && THEMES[cor] ? cor : s.settings.theme } };
      }
      setState(s);
    }
  }, [query.data]);

  if (query.isPending || (query.data?.state && !state)) {
    return <div className="min-h-screen bg-[var(--bg)] p-6 text-[var(--text)]"><SafeAreaTopScrim backgroundColor="var(--bg)" /><p className="pt-16 text-center text-[var(--dim)]">Carregando seu cardápio…</p></div>;
  }
  if (query.error) {
    return <div className="min-h-screen bg-[var(--bg)] p-6 text-[var(--text)]"><SafeAreaTopScrim backgroundColor="var(--bg)" /><div className="mx-auto max-w-md pt-16 text-center"><p className="font-semibold">Não consegui carregar o cardápio.</p><button className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--on-accent)]" onClick={() => query.refetch()}>Tentar de novo</button></div></div>;
  }
  if (!state) {
    return (
      <div className="min-h-screen bg-[var(--bg)] p-6 text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <div className="mx-auto max-w-md pt-16 text-center">
          <ChefHat className="mx-auto h-12 w-12 text-[var(--accent)]" aria-hidden />
          <h1 className="mt-4 text-2xl font-bold">Cardápio da Semana</h1>
          <p className="mt-2 text-[var(--dim)]">Monte a semana, organize as receitas e gere a lista de compras. Comece com os dados de demonstração.</p>
          <button className="mt-6 rounded-full bg-[var(--accent)] px-6 py-3 font-semibold text-[var(--on-accent)]" disabled={restore.isPending} onClick={() => restore.mutate()}>
            {restore.isPending ? "Preparando…" : "Começar com a demonstração"}
          </button>
        </div>
      </div>
    );
  }

  const theme = THEMES[state.settings.theme] ?? THEMES.verde!;
  const style = { "--accent": theme.accent, "--accent-soft": theme.soft } as CSSProperties;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]" style={style}>
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-5xl px-4 pb-32 pt-4 sm:px-6">
        <header className="no-print flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--accent)]">{state.settings.city || "Sua cidade"}</p>
            <h1 className="break-words text-2xl font-extrabold leading-tight sm:text-3xl">
              Cardápio da {state.settings.familyName || "família"}
            </h1>
            <p className="mt-1 text-sm text-[var(--dim)]">Demonstração com dados fictícios · suas edições ficam salvas</p>
          </div>
          <label className="flex items-center gap-2 rounded-2xl bg-[var(--surface)] px-3 py-2 shadow-sm ring-1 ring-[var(--border)]">
            <Users className="h-5 w-5 text-[var(--accent)]" aria-hidden />
            <span className="text-sm font-medium">Pessoas</span>
            <button aria-label="Diminuir número de pessoas" className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-soft)] font-bold" onClick={() => update({ ...state, settings: { ...state.settings, people: Math.max(1, state.settings.people - 1) } })}><Minus className="h-4 w-4" /></button>
            <span className="w-6 text-center text-lg font-bold" aria-label={`${state.settings.people} pessoas`}>{state.settings.people}</span>
            <button aria-label="Aumentar número de pessoas" className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-soft)] font-bold" onClick={() => update({ ...state, settings: { ...state.settings, people: Math.min(30, state.settings.people + 1) } })}><Plus className="h-4 w-4" /></button>
          </label>
        </header>

        {tab === "semana" && <WeekTab state={state} update={update} toast={showToast} goShopping={() => setTab("compras")} />}
        {tab === "receitas" && <RecipesTab state={state} update={update} toast={showToast} />}
        {tab === "compras" && <ShoppingTab state={state} update={update} toast={showToast} />}
        {tab === "despensa" && <PantryTab state={state} update={update} toast={showToast} />}
        {tab === "personalizar" && <PersonalizeTab state={state} update={update} toast={showToast} onRestore={() => restore.mutate()} restoring={restore.isPending} />}
      </main>

      {toast && (
        <div role="status" className="no-print fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-2xl bg-[var(--text)] px-4 py-3 text-center text-sm font-semibold text-[var(--bg)] shadow-lg">
          {toast}
        </div>
      )}

      <nav aria-label="Navegação principal" className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)] pb-safe">
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {([
            ["semana", "Semana", CalendarDays],
            ["receitas", "Receitas", BookOpen],
            ["compras", "Compras", ShoppingCart],
            ["despensa", "Despensa", Package],
            ["personalizar", "Personalizar", SlidersHorizontal],
          ] as [Tab, string, typeof CalendarDays][]).map(([key, label, Icon]) => (
            <button key={key} aria-label={label} aria-current={tab === key ? "page" : undefined}
              onClick={() => setTab(key)}
              className={`flex min-h-[3.75rem] flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-semibold ${tab === key ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}>
              <Icon className="h-6 w-6" aria-hidden />
              <span className="leading-none">{label}</span>
              {tab === key && <span className="h-1 w-6 rounded-full bg-[var(--accent)]" />}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

type TabProps = { state: State; update: (s: State, msg?: string) => void; toast: (m: string) => void };

function recipeName(state: State, slot: Slot): string {
  if (slot.freeText) return slot.freeText;
  return state.recipes.find((r) => r.id === slot.recipeId)?.name ?? "";
}

function WeekTab({ state, update, toast, goShopping }: TabProps & { goShopping: () => void }) {
  const [picking, setPicking] = useState<Slot | null>(null);
  const [printing, setPrinting] = useState(false);
  const [leftover, setLeftover] = useState("");
  const [leftoverError, setLeftoverError] = useState("");

  const filled = state.slots.filter((s) => s.recipeId || s.freeText).length;
  const weekCost = state.slots.reduce((sum, s) => {
    const r = state.recipes.find((x) => x.id === s.recipeId);
    return r ? sum + Math.round(r.costCents * state.settings.people / r.servings) : sum;
  }, 0);

  function setSlot(next: Slot, msg: string) {
    update({ ...state, slots: state.slots.map((s) => (s.day === next.day && s.meal === next.meal ? next : s)) }, msg);
    setPicking(null);
  }
  function autoFill() {
    const used = new Set<string>();
    const shuffled = (arr: Recipe[]) => [...arr].sort(() => Math.random() - 0.5);
    const pools: Record<Meal, Recipe[]> = {
      cafe: shuffled(state.recipes.filter((r) => r.category === "Café da manhã")),
      almoco: shuffled(state.recipes.filter((r) => r.category === "Almoço")),
      lanche: shuffled(state.recipes.filter((r) => r.category === "Lanche")),
      jantar: shuffled(state.recipes.filter((r) => r.category === "Jantar")),
    };
    const slots = state.slots.map((s) => {
      const pool = pools[s.meal];
      const pick = pool.find((r) => !used.has(r.id)) ?? pool[0];
      if (!pick) return s;
      used.add(pick.id);
      return { ...s, recipeId: pick.id, freeText: "" };
    });
    update({ ...state, slots }, "Semana montada com sugestões variadas, sem repetir prato principal.");
  }
  function menuText() {
    const lines = [`Cardápio da semana — ${state.settings.familyName || "família"} (${state.settings.people} pessoas)`, ""];
    DAYS.forEach((day, i) => {
      lines.push(day);
      MEALS.forEach((m) => {
        const slot = state.slots.find((s) => s.day === i && s.meal === m.key);
        const name = slot ? recipeName(state, slot) : "";
        lines.push(`• ${m.label}: ${name || "—"}`);
      });
      lines.push("");
    });
    return lines.join("\n").trim();
  }
  const suggestion = useMemo(() => {
    const pantryNames = state.pantry.filter((p) => p.qty > 0).map((p) => norm(p.name));
    let best: { recipe: Recipe; hits: string[] } | null = null;
    for (const r of state.recipes) {
      const hits = r.ingredients.filter((i) => pantryNames.includes(norm(i.name))).map((i) => i.name);
      if (hits.length >= 2 && (!best || hits.length > best.hits.length)) best = { recipe: r, hits };
    }
    return best;
  }, [state]);

  return (
    <section className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={autoFill} className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)]">
          <Sparkles className="h-5 w-5" aria-hidden /> Montar semana pra mim
        </button>
        <button onClick={async () => toast(await copyText(menuText()) ? "Cardápio copiado. É só colar onde quiser." : "Não consegui copiar automaticamente.")} className="flex items-center gap-2 rounded-full bg-[var(--surface)] px-4 py-2.5 font-semibold ring-1 ring-[var(--border)]">
          <Copy className="h-5 w-5" aria-hidden /> Copiar cardápio
        </button>
        <button onClick={() => setPrinting(true)} className="flex items-center gap-2 rounded-full bg-[var(--surface)] px-4 py-2.5 font-semibold ring-1 ring-[var(--border)]">
          <Printer className="h-5 w-5" aria-hidden /> Para imprimir
        </button>
        <button onClick={goShopping} className="flex items-center gap-2 rounded-full bg-[var(--surface)] px-4 py-2.5 font-semibold ring-1 ring-[var(--border)]">
          <ShoppingCart className="h-5 w-5" aria-hidden /> Gerar lista de compras
        </button>
      </div>
      <p className="mt-3 text-sm text-[var(--dim)]">
        {filled} de 28 refeições planejadas · custo estimado da semana para {state.settings.people} pessoas: <strong className="text-[var(--text)]">{brl(weekCost)}</strong>. Toque num espaço para escolher, trocar ou escrever um prato.
      </p>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {DAYS.map((day, dayIdx) => (
          <article key={day} className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]">
            <h2 className="text-lg font-bold">{day}</h2>
            <div className="mt-3 space-y-2">
              {MEALS.map((m) => {
                const slot = state.slots.find((s) => s.day === dayIdx && s.meal === m.key) ?? { day: dayIdx, meal: m.key, recipeId: null, freeText: "" };
                const name = recipeName(state, slot);
                const recipe = state.recipes.find((r) => r.id === slot.recipeId);
                return (
                  <button key={m.key} onClick={() => setPicking(slot)}
                    aria-label={`${day}, ${m.label}: ${name || "vazio, tocar para escolher"}`}
                    className="flex w-full items-center gap-3 rounded-2xl bg-[var(--bg)] px-3 py-2.5 text-left ring-1 ring-[var(--border)]">
                    <span className="w-24 shrink-0 text-xs font-bold uppercase tracking-wide text-[var(--dim)]">{m.label}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`block break-words font-semibold leading-snug ${name ? "" : "text-[var(--dim)]"}`}>{name || "Escolher prato"}</span>
                      {recipe && <span className="mt-0.5 flex items-center gap-2 text-xs text-[var(--dim)]"><Clock className="h-3.5 w-3.5" aria-hidden />{recipe.timeMin} min · {brl(Math.round(recipe.costCents * state.settings.people / recipe.servings))}</span>}
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[var(--dim)]" aria-hidden />
                  </button>
                );
              })}
            </div>
          </article>
        ))}
      </div>

      <article className="mt-5 rounded-3xl bg-[var(--accent-soft)] p-4 ring-1 ring-[var(--border)] sm:p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Refrigerator className="h-6 w-6 text-[var(--accent)]" aria-hidden /> Aproveitamento</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">Anote as sobras reaproveitadas para não desperdiçar comida.</p>
        {state.settings.leftovers.length === 0
          ? <p className="mt-3 text-sm">Nenhuma sobra anotada. Quando sobrar algo do almoço, registre aqui.</p>
          : <ul className="mt-3 space-y-2">{state.settings.leftovers.map((l, i) => (
              <li key={i} className="flex items-center gap-2 rounded-2xl bg-[var(--surface)] px-3 py-2 ring-1 ring-[var(--border)]">
                <span className="min-w-0 flex-1 break-words">{l}</span>
                <button aria-label={`Remover sobra: ${l}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--danger)]"
                  onClick={() => update({ ...state, settings: { ...state.settings, leftovers: state.settings.leftovers.filter((_, j) => j !== i) } }, "Sobra removida.")}>
                  <Trash2 className="h-5 w-5" aria-hidden />
                </button>
              </li>))}</ul>}
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => {
          e.preventDefault();
          if (!leftover.trim()) { setLeftoverError("Escreva o que sobrou, ex.: arroz cozido."); return; }
          setLeftoverError("");
          update({ ...state, settings: { ...state.settings, leftovers: [...state.settings.leftovers, leftover.trim()] } }, "Sobra anotada.");
          setLeftover("");
        }}>
          <label className="sr-only" htmlFor="leftover-input">Nova sobra reaproveitada</label>
          <input {...FIELDS.saveState.state.settings.leftovers} id="leftover-input" value={leftover} onChange={(e) => setLeftover(e.target.value)} placeholder="Ex.: feijão de ontem, 1 pote"
            className="min-w-0 flex-1 rounded-full bg-[var(--surface)] px-4 py-2.5 ring-1 ring-[var(--border)]" />
          <button type="submit" className="rounded-full bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)]">Anotar</button>
        </form>
        {leftoverError && <p role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">{leftoverError}</p>}
        {suggestion && (
          <div className="mt-4 rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
            <p className="text-sm font-semibold text-[var(--accent)]">Com o que já tem em casa</p>
            <p className="mt-1 break-words"><strong>{suggestion.recipe.name}</strong> usa {suggestion.hits.join(", ").toLowerCase()} da sua despensa.</p>
            <button className="mt-3 rounded-full bg-[var(--accent)] px-4 py-2 font-semibold text-[var(--on-accent)]"
              onClick={() => {
                const empty = state.slots.find((s) => s.meal === "jantar" && !s.recipeId && !s.freeText) ?? state.slots.find((s) => s.meal === "jantar");
                if (empty) update({ ...state, slots: state.slots.map((s) => (s.day === empty.day && s.meal === "jantar" ? { ...s, recipeId: suggestion.recipe.id, freeText: "" } : s)) }, `${suggestion.recipe.name} entrou no jantar de ${DAYS[empty.day]}.`);
              }}>
              Colocar no jantar
            </button>
          </div>
        )}
      </article>

      {picking && <SlotPicker state={state} slot={picking} onClose={() => setPicking(null)} onPick={setSlot} />}
      {printing && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[var(--bg)] p-4 sm:p-8" role="dialog" aria-label="Cardápio para imprimir">
          <div className="mx-auto max-w-3xl">
            <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-[var(--dim)]">Versão limpa para imprimir pelo navegador ou celular (compartilhar → imprimir).</p>
              <button onClick={() => setPrinting(false)} className="flex items-center gap-1 rounded-full bg-[var(--surface)] px-4 py-2 font-semibold ring-1 ring-[var(--border)]"><X className="h-5 w-5" aria-hidden /> Fechar</button>
            </div>
            <h2 className="text-2xl font-extrabold">Cardápio da semana — {state.settings.familyName}</h2>
            <p className="mt-1 text-[var(--dim)]">{state.settings.people} pessoas{state.settings.city ? ` · ${state.settings.city}` : ""}</p>
            <div className="mt-5 space-y-4">
              {DAYS.map((day, i) => (
                <div key={day} className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
                  <h3 className="font-bold">{day}</h3>
                  <ul className="mt-2 space-y-1">
                    {MEALS.map((m) => {
                      const slot = state.slots.find((s) => s.day === i && s.meal === m.key);
                      return <li key={m.key} className="break-words"><strong>{m.label}:</strong> {slot ? recipeName(state, slot) || "—" : "—"}</li>;
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function SlotPicker({ state, slot, onClose, onPick }: { state: State; slot: Slot; onClose: () => void; onPick: (s: Slot, msg: string) => void }) {
  const meal = MEALS.find((m) => m.key === slot.meal)!;
  const [search, setSearch] = useState("");
  const [free, setFree] = useState(slot.freeText);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);
  const options = state.recipes.filter((r) =>
    (showAll || r.category === meal.cat || (slot.meal === "jantar" && r.category === "Almoço")) &&
    norm(r.name).includes(norm(search)));
  return (
    <Modal title={`${DAYS[slot.day]} · ${meal.label}`} onClose={onClose}>
      <label className="flex items-center gap-2 rounded-full bg-[var(--bg)] px-4 py-2 ring-1 ring-[var(--border)]">
        <Search className="h-5 w-5 text-[var(--dim)]" aria-hidden />
        <span className="sr-only">Buscar receita</span>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar no banco de receitas" className="min-w-0 flex-1 bg-transparent outline-none" />
      </label>
      <label className="mt-3 flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
        Mostrar receitas de todas as categorias
      </label>
      <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
        {options.length === 0 && <p className="rounded-2xl bg-[var(--bg)] p-4 text-sm text-[var(--dim)]">Nenhuma receita encontrada. Escreva um prato livre abaixo ou cadastre na aba Receitas.</p>}
        {options.map((r) => (
          <button key={r.id} onClick={() => onPick({ ...slot, recipeId: r.id, freeText: "" }, `${r.name} entrou em ${DAYS[slot.day]} (${meal.label.toLowerCase()}).`)}
            className="flex w-full items-center gap-3 rounded-2xl bg-[var(--bg)] px-4 py-3 text-left ring-1 ring-[var(--border)]">
            <span className="min-w-0 flex-1">
              <span className="block break-words font-semibold leading-snug">{r.name}</span>
              <span className="text-xs text-[var(--dim)]">{r.category} · {r.timeMin} min · {brl(r.costCents)} p/ {r.servings} pessoas</span>
            </span>
            {slot.recipeId === r.id && <Check className="h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden />}
          </button>
        ))}
      </div>
      <form className="mt-4" onSubmit={(e) => {
        e.preventDefault();
        if (!free.trim()) { setError("Escreva o nome do prato livre ou escolha uma receita acima."); return; }
        onPick({ ...slot, recipeId: null, freeText: free.trim() }, `“${free.trim()}” entrou em ${DAYS[slot.day]}.`);
      }}>
        <label htmlFor="free-dish" className="text-sm font-semibold">Ou escreva um prato livre</label>
        <div className="mt-1 flex flex-wrap gap-2">
          <input {...FIELDS.saveState.state.slots.freeText} id="free-dish" value={free} onChange={(e) => setFree(e.target.value)} placeholder="Ex.: sobra de ontem, lanche na casa da vó"
            className="min-w-0 flex-1 rounded-full bg-[var(--bg)] px-4 py-2.5 ring-1 ring-[var(--border)]" />
          <button type="submit" className="rounded-full bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)]">Usar prato livre</button>
        </div>
        {error && <p role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">{error}</p>}
      </form>
      {(slot.recipeId || slot.freeText) && (
        <button onClick={() => onPick({ ...slot, recipeId: null, freeText: "" }, "Espaço esvaziado.")}
          className="mt-4 flex items-center gap-2 rounded-full px-4 py-2.5 font-semibold text-[var(--danger)] ring-1 ring-[var(--border)]">
          <Trash2 className="h-5 w-5" aria-hidden /> Remover prato deste espaço
        </button>
      )}
    </Modal>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-label={title}>
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-5 pb-safe text-[var(--text)] shadow-xl sm:rounded-3xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="min-w-0 break-words text-xl font-bold leading-snug">{title}</h2>
          <button aria-label="Fechar" onClick={onClose} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg)] ring-1 ring-[var(--border)]"><X className="h-5 w-5" aria-hidden /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function RecipesTab({ state, update, toast }: TabProps) {
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("Todas");
  const [maxTime, setMaxTime] = useState("");
  const [maxCost, setMaxCost] = useState("");
  const [tag, setTag] = useState("Todas");
  const [onlyFav, setOnlyFav] = useState(false);
  const [detail, setDetail] = useState<Recipe | null>(null);
  const [editing, setEditing] = useState<Recipe | "new" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const tags = useMemo(() => [...new Set(state.recipes.flatMap((r) => r.tags))].sort(), [state]);
  const list = state.recipes.filter((r) =>
    norm(r.name).includes(norm(search)) &&
    (cat === "Todas" || r.category === cat) &&
    (!maxTime || r.timeMin <= Number(maxTime)) &&
    (!maxCost || r.costCents <= parseMoney(maxCost)) &&
    (tag === "Todas" || r.tags.includes(tag)) &&
    (!onlyFav || r.favorite));
  const people = state.settings.people;

  return (
    <section className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Banco de receitas</h2>
        <button onClick={() => setEditing("new")} className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)]">
          <Plus className="h-5 w-5" aria-hidden /> Receita própria
        </button>
      </div>
      <label className="mt-4 flex items-center gap-2 rounded-full bg-[var(--surface)] px-4 py-2 ring-1 ring-[var(--border)]">
        <Search className="h-5 w-5 text-[var(--dim)]" aria-hidden />
        <span className="sr-only">Buscar receita</span>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar receita…" className="min-w-0 flex-1 bg-transparent outline-none" />
      </label>
      <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-5">
        <label className="text-sm font-medium">Categoria
          <select aria-label="Filtrar por categoria" value={cat} onChange={(e) => setCat(e.target.value)} className="mt-1 w-full rounded-2xl bg-[var(--surface)] px-3 py-2.5 ring-1 ring-[var(--border)]">
            {["Todas", ...RECIPE_CATS].map((c) => <option key={c}>{c}</option>)}
          </select></label>
        <label className="text-sm font-medium">Etiqueta
          <select aria-label="Filtrar por etiqueta" value={tag} onChange={(e) => setTag(e.target.value)} className="mt-1 w-full rounded-2xl bg-[var(--surface)] px-3 py-2.5 ring-1 ring-[var(--border)]">
            {["Todas", ...tags].map((t) => <option key={t}>{t}</option>)}
          </select></label>
        <label className="text-sm font-medium">Tempo máximo (min)
          <input aria-label="Tempo máximo em minutos" inputMode="numeric" value={maxTime} onChange={(e) => setMaxTime(e.target.value.replace(/\D/g, ""))} placeholder="Ex.: 30" className="mt-1 w-full rounded-2xl bg-[var(--surface)] px-3 py-2.5 ring-1 ring-[var(--border)]" /></label>
        <label className="text-sm font-medium">Custo máximo (R$)
          <input aria-label="Custo máximo em reais" inputMode="decimal" value={maxCost} onChange={(e) => setMaxCost(e.target.value)} placeholder="Ex.: 25,00" className="mt-1 w-full rounded-2xl bg-[var(--surface)] px-3 py-2.5 ring-1 ring-[var(--border)]" /></label>
        <label className="flex items-center gap-2 self-end rounded-2xl bg-[var(--surface)] px-3 py-3 text-sm font-medium ring-1 ring-[var(--border)]">
          <input type="checkbox" checked={onlyFav} onChange={(e) => setOnlyFav(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" /> Só favoritas
        </label>
      </div>
      <p className="mt-3 text-sm text-[var(--dim)]">{list.length} receita(s) · quantidades e custos ajustados para {people} pessoas. Etiquetas são só organização, sem promessa de saúde.</p>

      {list.length === 0 && <p className="mt-4 rounded-3xl bg-[var(--surface)] p-5 ring-1 ring-[var(--border)]">Nenhuma receita com esses filtros. Limpe a busca ou cadastre uma receita própria.</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {list.map((r) => (
          <article key={r.id} className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]">
            <div className="flex items-start gap-2">
              <button className="min-w-0 flex-1 text-left" onClick={() => setDetail(r)} aria-label={`Ver ficha de ${r.name}`}>
                <h3 className="break-words font-bold leading-snug">{r.name}</h3>
                <p className="mt-1 text-sm text-[var(--dim)]">{r.category} · {r.timeMin} min · rende {r.servings} · {brl(Math.round(r.costCents * people / r.servings))} p/ {people}</p>
              </button>
              <button aria-label={r.favorite ? `Desfavoritar ${r.name}` : `Favoritar ${r.name}`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg)] ring-1 ring-[var(--border)]"
                onClick={() => update({ ...state, recipes: state.recipes.map((x) => x.id === r.id ? { ...x, favorite: !x.favorite } : x) }, r.favorite ? "Removida das favoritas." : "Favoritada!")}>
                <Heart className={`h-5 w-5 ${r.favorite ? "fill-[var(--accent)] text-[var(--accent)]" : "text-[var(--dim)]"}`} aria-hidden />
              </button>
            </div>
            {r.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{r.tags.map((t) => <span key={t} className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold">{t}</span>)}</div>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => setDetail(r)} className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)]">Ver ficha</button>
              <button onClick={() => setEditing(r)} className="flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold ring-1 ring-[var(--border)]"><Pencil className="h-4 w-4" aria-hidden /> Editar</button>
              {confirmDelete === r.id
                ? <button className="rounded-full bg-[var(--danger)] px-3 py-2 text-sm font-semibold text-white"
                    onClick={() => { update({ ...state, recipes: state.recipes.filter((x) => x.id !== r.id), slots: state.slots.map((s) => s.recipeId === r.id ? { ...s, recipeId: null } : s) }, "Receita excluída e retirada da semana."); setConfirmDelete(null); }}>
                    Confirmar exclusão</button>
                : <button onClick={() => setConfirmDelete(r.id)} className="flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-[var(--danger)] ring-1 ring-[var(--border)]"><Trash2 className="h-4 w-4" aria-hidden /> Excluir</button>}
            </div>
          </article>
        ))}
      </div>

      {detail && (
        <Modal title={detail.name} onClose={() => setDetail(null)}>
          <p className="text-sm text-[var(--dim)]">{detail.category} · {detail.timeMin} min · rendimento original {detail.servings} pessoas · custo estimado {brl(Math.round(detail.costCents * people / detail.servings))} para {people}</p>
          {detail.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{detail.tags.map((t) => <span key={t} className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold">{t}</span>)}</div>}
          <h3 className="mt-4 font-bold">Ingredientes para {people} pessoas</h3>
          <ul className="mt-2 space-y-1.5">
            {detail.ingredients.map((i, idx) => (
              <li key={idx} className="flex justify-between gap-3 rounded-xl bg-[var(--bg)] px-3 py-2 ring-1 ring-[var(--border)]">
                <span className="min-w-0 break-words">{i.name}</span>
                <strong className="shrink-0">{fmtQty(Math.round(i.qty * people / detail.servings * 10) / 10)} {i.unit}</strong>
              </li>
            ))}
          </ul>
          <h3 className="mt-4 font-bold">Modo de preparo resumido</h3>
          <p className="mt-1 break-words leading-relaxed">{detail.steps || "Sem preparo cadastrado."}</p>
        </Modal>
      )}
      {editing && <RecipeForm state={state} recipe={editing === "new" ? null : editing} update={update} toast={toast} onClose={() => setEditing(null)} />}
    </section>
  );
}

function RecipeForm({ state, recipe, update, toast, onClose }: TabProps & { recipe: Recipe | null; onClose: () => void }) {
  const [name, setName] = useState(recipe?.name ?? "");
  const [category, setCategory] = useState(recipe?.category ?? "Almoço");
  const [timeMin, setTimeMin] = useState(String(recipe?.timeMin ?? 30));
  const [servings, setServings] = useState(String(recipe?.servings ?? 4));
  const [cost, setCost] = useState(recipe ? (recipe.costCents / 100).toFixed(2).replace(".", ",") : "");
  const [tags, setTags] = useState(recipe?.tags.join(", ") ?? "");
  const [ingredients, setIngredients] = useState(recipe?.ingredients.map((i) => `${i.name}; ${fmtQty(i.qty)}; ${i.unit}; ${i.category}`).join("\n") ?? "");
  const [steps, setSteps] = useState(recipe?.steps ?? "");
  const [error, setError] = useState("");
  const inputCls = "mt-1 w-full rounded-2xl bg-[var(--bg)] px-3 py-2.5 ring-1 ring-[var(--border)]";
  return (
    <Modal title={recipe ? "Editar receita" : "Nova receita própria"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        const parsedIng = ingredients.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
          const [n = "", q = "", u = "un", c = "Mercearia"] = l.split(";").map((x) => x.trim());
          return { name: n, qty: parseFloat(q.replace(",", ".")), unit: u || "un", category: MARKET_CATS.includes(c) ? c : "Mercearia" };
        });
        if (!name.trim()) return setError("Dê um nome à receita.");
        if (!Number(timeMin) || Number(timeMin) < 1) return setError("Informe o tempo em minutos (maior que zero).");
        if (!Number(servings) || Number(servings) < 1) return setError("Informe para quantas pessoas a receita rende.");
        if (parsedIng.length === 0 || parsedIng.some((i) => !i.name || !(i.qty > 0))) return setError("Confira os ingredientes: um por linha, no formato nome; quantidade; unidade; categoria.");
        const next: Recipe = {
          id: recipe?.id ?? uid(), name: name.trim(), category, timeMin: Number(timeMin), servings: Number(servings),
          costCents: cost.trim() ? Math.max(0, parseMoney(cost) || 0) : 0,
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 10),
          favorite: recipe?.favorite ?? false, ingredients: parsedIng, steps: steps.trim(),
        };
        update({ ...state, recipes: recipe ? state.recipes.map((r) => r.id === recipe.id ? next : r) : [next, ...state.recipes] },
          recipe ? "Receita atualizada." : "Receita própria adicionada ao banco.");
        onClose();
      }}>
        <label className="block text-sm font-semibold">Nome da receita<input {...FIELDS.saveState.state.recipes.name} aria-label="Nome da receita" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Bolo de fubá da vó" className={inputCls} /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-sm font-semibold">Categoria
            <select aria-label="Categoria da receita" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>{RECIPE_CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="block text-sm font-semibold">Tempo (min)<input {...FIELDS.saveState.state.recipes.timeMin} aria-label="Tempo em minutos" inputMode="numeric" value={timeMin} onChange={(e) => setTimeMin(e.target.value.replace(/\D/g, ""))} className={inputCls} /></label>
          <label className="block text-sm font-semibold">Rende (pessoas)<input {...FIELDS.saveState.state.recipes.servings} aria-label="Rendimento em pessoas" inputMode="numeric" value={servings} onChange={(e) => setServings(e.target.value.replace(/\D/g, ""))} className={inputCls} /></label>
          <label className="block text-sm font-semibold">Custo estimado (R$)<input aria-label="Custo estimado em reais" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="Ex.: 28,50" className={inputCls} /></label>
        </div>
        <label className="block text-sm font-semibold">Etiquetas (separadas por vírgula)
          <input aria-label="Etiquetas da receita" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Ex.: vegetariano, rápido, econômico" className={inputCls} /></label>
        <label className="block text-sm font-semibold">Ingredientes — um por linha: nome; quantidade; unidade; categoria do mercado
          <textarea aria-label="Ingredientes da receita" value={ingredients} onChange={(e) => setIngredients(e.target.value)} rows={5}
            placeholder={"Arroz branco; 400; g; Mercearia\nPeito de frango; 700; g; Açougue e peixaria"} className={inputCls} /></label>
        <p className="text-xs text-[var(--dim)]">Categorias: {MARKET_CATS.join(" · ")}</p>
        <label className="block text-sm font-semibold">Modo de preparo resumido
          <textarea {...FIELDS.saveState.state.recipes.steps} aria-label="Modo de preparo" value={steps} onChange={(e) => setSteps(e.target.value)} rows={3} placeholder="Resuma os passos principais…" className={inputCls} /></label>
        {error && <p role="alert" className="text-sm font-medium text-[var(--danger)]">{error}</p>}
        <button type="submit" className="w-full rounded-full bg-[var(--accent)] py-3 font-semibold text-[var(--on-accent)]">{recipe ? "Salvar alterações" : "Adicionar receita"}</button>
      </form>
    </Modal>
  );
}

function generateShopping(state: State): State["shopping"] {
  const people = state.settings.people;
  const map = new Map<string, State["shopping"][number]>();
  for (const slot of state.slots) {
    const r = state.recipes.find((x) => x.id === slot.recipeId);
    if (!r) continue;
    for (const i of r.ingredients) {
      const qty = Math.round(i.qty * people / r.servings * 10) / 10;
      const key = `${norm(i.name)}|${norm(i.unit)}`;
      const existing = map.get(key);
      if (existing) existing.qty = Math.round((existing.qty + qty) * 10) / 10;
      else map.set(key, { id: uid(), name: i.name, qty, unit: i.unit, category: i.category, checked: false, priceCents: null, manual: false });
    }
  }
  const items: State["shopping"] = [];
  for (const item of map.values()) {
    const inPantry = state.pantry.filter((p) => norm(p.name) === norm(item.name) && norm(p.unit) === norm(item.unit)).reduce((s, p) => s + p.qty, 0);
    const remaining = Math.round((item.qty - inPantry) * 10) / 10;
    if (remaining > 0) items.push({ ...item, qty: remaining });
  }
  const manual = state.shopping.filter((i) => i.manual);
  return [...items.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)), ...manual];
}

function ShoppingTab({ state, update, toast }: TabProps) {
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const [unit, setUnit] = useState("un");
  const [category, setCategory] = useState("Mercearia");
  const [error, setError] = useState("");
  const [budget, setBudget] = useState((state.settings.budgetCents / 100).toFixed(2).replace(".", ","));
  const totalPaid = state.shopping.reduce((s, i) => s + (i.priceCents ?? 0), 0);
  const checkedCount = state.shopping.filter((i) => i.checked).length;
  const budgetPct = state.settings.budgetCents > 0 ? Math.min(100, Math.round(totalPaid / state.settings.budgetCents * 100)) : 0;
  const groups = MARKET_CATS.map((c) => [c, state.shopping.filter((i) => i.category === c)] as const).filter(([, items]) => items.length > 0);

  function patchItem(id: string, patch: Partial<State["shopping"][number]>, msg?: string) {
    update({ ...state, shopping: state.shopping.map((i) => i.id === id ? { ...i, ...patch } : i) }, msg);
  }
  function whatsappText() {
    const lines = [`Lista de compras da semana — ${state.settings.familyName || "família"}`, ""];
    for (const [cat, items] of groups) {
      lines.push(cat.toUpperCase());
      items.forEach((i) => lines.push(`${i.checked ? "✅" : "⬜"} ${i.name} — ${fmtQty(i.qty)} ${i.unit}`));
      lines.push("");
    }
    lines.push(`Orçamento da semana: ${brl(state.settings.budgetCents)}`);
    return lines.join("\n").trim();
  }

  return (
    <section className="mt-5">
      <h2 className="text-xl font-bold">Lista de compras</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">Gerada do cardápio para {state.settings.people} pessoas, somando ingredientes repetidos e descontando o que já está na despensa.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)]"
          onClick={() => {
            const items = generateShopping(state);
            update({ ...state, shopping: items }, items.length ? `Lista gerada com ${items.length} itens (despensa descontada).` : "Nada para comprar: o cardápio está vazio ou a despensa cobre tudo.");
          }}>
          <Sparkles className="h-5 w-5" aria-hidden /> Gerar do cardápio
        </button>
        <button className="flex items-center gap-2 rounded-full bg-[var(--surface)] px-4 py-2.5 font-semibold ring-1 ring-[var(--border)]"
          onClick={async () => {
            if (!state.shopping.length) { toast("Gere a lista primeiro para copiar."); return; }
            toast(await copyText(whatsappText()) ? "Lista copiada, pronta para colar no WhatsApp." : "Não consegui copiar automaticamente.");
          }}>
          <MessageCircle className="h-5 w-5" aria-hidden /> Copiar para WhatsApp
        </button>
      </div>

      <article className="mt-4 rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-[var(--dim)]"><Wallet className="h-5 w-5 text-[var(--accent)]" aria-hidden /> Orçamento da semana</p>
            <p className="mt-1 text-2xl font-extrabold">{brl(totalPaid)} <span className="text-base font-semibold text-[var(--dim)]">de {brl(state.settings.budgetCents)}</span></p>
            <p className="text-sm text-[var(--dim)]">{checkedCount} de {state.shopping.length} itens comprados</p>
          </div>
          <form className="flex items-end gap-2" onSubmit={(e) => {
            e.preventDefault();
            const cents = parseMoney(budget);
            if (!budget.trim() || Number.isNaN(cents) || cents < 0) { toast("Informe um orçamento válido, ex.: 450,00."); return; }
            update({ ...state, settings: { ...state.settings, budgetCents: cents } }, "Orçamento atualizado.");
          }}>
            <label className="text-sm font-medium">Orçamento (R$)
              <input aria-label="Orçamento da semana em reais" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} className="mt-1 block w-32 rounded-2xl bg-[var(--bg)] px-3 py-2.5 ring-1 ring-[var(--border)]" /></label>
            <button type="submit" className="rounded-full bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)]">Salvar</button>
          </form>
        </div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-[var(--bg)] ring-1 ring-[var(--border)]" role="progressbar" aria-valuenow={budgetPct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso do orçamento">
          <div className={`h-full rounded-full ${totalPaid > state.settings.budgetCents && state.settings.budgetCents > 0 ? "bg-[var(--danger)]" : "bg-[var(--accent)]"}`} style={{ width: `${budgetPct}%` }} />
        </div>
        {state.settings.budgetCents > 0 && totalPaid > state.settings.budgetCents &&
          <p className="mt-2 flex items-center gap-1 text-sm font-semibold text-[var(--danger)]"><AlertTriangle className="h-4 w-4" aria-hidden /> Passou do orçamento em {brl(totalPaid - state.settings.budgetCents)}.</p>}
      </article>

      {state.shopping.length === 0 && (
        <p className="mt-4 rounded-3xl bg-[var(--surface)] p-5 ring-1 ring-[var(--border)]">
          A lista está vazia. Monte a semana na aba Semana e toque em “Gerar do cardápio”, ou adicione um item manual abaixo.
        </p>
      )}
      {groups.map(([cat, items]) => (
        <div key={cat} className="mt-5">
          <h3 className="font-bold">{cat}</h3>
          <ul className="mt-2 space-y-2">
            {items.map((i) => (
              <li key={i.id} className="rounded-2xl bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
                <div className="flex items-center gap-3">
                  <input type="checkbox" checked={i.checked} aria-label={`Marcar ${i.name} como comprado`}
                    onChange={(e) => patchItem(i.id, { checked: e.target.checked })} className="h-6 w-6 shrink-0 accent-[var(--accent)]" />
                  <span className={`min-w-0 flex-1 break-words font-semibold leading-snug ${i.checked ? "text-[var(--dim)] line-through" : ""}`}>
                    {i.name} <span className="font-medium text-[var(--dim)]">· {fmtQty(i.qty)} {i.unit}{i.manual ? " · manual" : ""}</span>
                  </span>
                  <button aria-label={`Remover ${i.name} da lista`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--danger)]"
                    onClick={() => update({ ...state, shopping: state.shopping.filter((x) => x.id !== i.id) }, "Item removido da lista.")}>
                    <Trash2 className="h-5 w-5" aria-hidden />
                  </button>
                </div>
                <label className="mt-2 flex items-center gap-2 pl-9 text-sm text-[var(--dim)]">Preço pago (R$)
                  <input aria-label={`Preço pago por ${i.name}`} inputMode="decimal" placeholder="0,00"
                    defaultValue={i.priceCents != null ? (i.priceCents / 100).toFixed(2).replace(".", ",") : ""}
                    key={`${i.id}-${i.priceCents ?? "none"}`}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      const cents = v ? parseMoney(v) : null;
                      if (v && (Number.isNaN(cents) || (cents ?? 0) < 0)) { toast("Preço inválido. Use o formato 12,90."); return; }
                      if (cents !== i.priceCents) patchItem(i.id, { priceCents: cents, checked: cents != null ? true : i.checked }, cents != null ? `Preço de ${i.name} lançado.` : undefined);
                    }}
                    className="w-28 rounded-full bg-[var(--bg)] px-3 py-1.5 ring-1 ring-[var(--border)]" />
                </label>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <form className="mt-6 rounded-3xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" onSubmit={(e) => {
        e.preventDefault();
        const q = parseFloat(qty.replace(",", "."));
        if (!name.trim()) return setError("Escreva o nome do item.");
        if (!(q > 0)) return setError("Informe uma quantidade maior que zero.");
        setError("");
        update({ ...state, shopping: [...state.shopping, { id: uid(), name: name.trim(), qty: q, unit: unit.trim() || "un", category, checked: false, priceCents: null, manual: true }] }, "Item manual adicionado.");
        setName(""); setQty("1");
      }}>
        <h3 className="font-bold">Adicionar item manual</h3>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <label className="col-span-2 text-sm font-medium">Item<input {...FIELDS.saveState.state.shopping.name} aria-label="Nome do item manual" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: papel toalha" className="mt-1 w-full rounded-2xl bg-[var(--bg)] px-3 py-2.5 ring-1 ring-[var(--border)]" /></label>
          <label className="text-sm font-medium">Qtd.<input {...FIELDS.saveState.state.shopping.qty} aria-label="Quantidade do item manual" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} className="mt-1 w-full rounded-2xl bg-[var(--bg)] px-3 py-2.5 ring-1 ring-[var(--border)]" /></label>
          <label className="text-sm font-medium">Unidade<input {...FIELDS.saveState.state.shopping.unit} aria-label="Unidade do item manual" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="un, g, ml…" className="mt-1 w-full rounded-2xl bg-[var(--bg)] px-3 py-2.5 ring-1 ring-[var(--border)]" /></label>
          <label className="col-span-2 text-sm font-medium sm:col-span-3">Categoria
            <select aria-label="Categoria do item manual" value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full rounded-2xl bg-[var(--bg)] px-3 py-2.5 ring-1 ring-[var(--border)]">{MARKET_CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
          <button type="submit" className="self-end rounded-full bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)]">Adicionar</button>
        </div>
        {error && <p role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">{error}</p>}
      </form>
    </section>
  );
}

function PantryTab({ state, update, toast }: TabProps) {
  const [editing, setEditing] = useState<State["pantry"][number] | "new" | null>(null);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const daysLeft = (expiry: string) => {
    if (!expiry) return null;
    const d = new Date(`${expiry}T00:00:00`);
    return Math.round((d.getTime() - today.getTime()) / 86400000);
  };
  const expiring = state.pantry.filter((p) => { const d = daysLeft(p.expiry); return d != null && d <= 7; });
  const sorted = [...state.pantry].sort((a, b) => (a.expiry || "9999").localeCompare(b.expiry || "9999"));

  return (
    <section className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Despensa</h2>
        <button onClick={() => setEditing("new")} className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)]">
          <Plus className="h-5 w-5" aria-hidden /> Adicionar item
        </button>
      </div>
      <p className="mt-1 text-sm text-[var(--dim)]">O que já tem em casa é descontado ao gerar a lista de compras.</p>
      {expiring.length > 0 && (
        <div className="mt-4 rounded-3xl bg-[var(--warn-soft)] p-4 ring-1 ring-[var(--border)]" role="alert">
          <p className="flex items-center gap-2 font-bold text-[var(--warn)]"><AlertTriangle className="h-5 w-5" aria-hidden /> Vence em até 7 dias</p>
          <ul className="mt-2 space-y-1">
            {expiring.map((p) => {
              const d = daysLeft(p.expiry)!;
              return <li key={p.id} className="break-words"><strong>{p.name}</strong> — {fmtQty(p.qty)} {p.unit} · {d < 0 ? `venceu há ${-d} dia(s)` : d === 0 ? "vence hoje" : `vence em ${d} dia(s)`}</li>;
            })}
          </ul>
        </div>
      )}
      {state.pantry.length === 0 && <p className="mt-4 rounded-3xl bg-[var(--surface)] p-5 ring-1 ring-[var(--border)]">Despensa vazia. Cadastre o que já tem em casa para a lista de compras não duplicar itens.</p>}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {sorted.map((p) => {
          const d = daysLeft(p.expiry);
          return (
            <li key={p.id} className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)]">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="break-words font-bold leading-snug">{p.name}</h3>
                  <p className="mt-1 text-sm text-[var(--dim)]">{fmtQty(p.qty)} {p.unit} · {p.category}</p>
                  <p className={`mt-1 text-sm font-medium ${d != null && d <= 7 ? "text-[var(--warn)]" : "text-[var(--dim)]"}`}>
                    {p.expiry ? `Validade: ${new Date(`${p.expiry}T00:00:00`).toLocaleDateString("pt-BR")}${d != null && d <= 7 ? (d < 0 ? " (vencido)" : d === 0 ? " (hoje)" : ` (em ${d} dias)`) : ""}` : "Sem validade cadastrada"}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => setEditing(p)} className="flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold ring-1 ring-[var(--border)]"><Pencil className="h-4 w-4" aria-hidden /> Editar</button>
                <button className="rounded-full px-3 py-2 text-sm font-semibold ring-1 ring-[var(--border)]"
                  onClick={() => update({ ...state, pantry: state.pantry.map((x) => x.id === p.id ? { ...x, qty: Math.max(0, Math.round((x.qty - 1) * 10) / 10) } : x) }, `Baixa de 1 ${p.unit} em ${p.name}.`)}>
                  Baixar 1 {p.unit}
                </button>
                <button className="flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-[var(--danger)] ring-1 ring-[var(--border)]"
                  onClick={() => update({ ...state, pantry: state.pantry.filter((x) => x.id !== p.id) }, `${p.name} saiu da despensa.`)}>
                  <Trash2 className="h-4 w-4" aria-hidden /> Remover
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {editing && <PantryForm state={state} item={editing === "new" ? null : editing} update={update} toast={toast} onClose={() => setEditing(null)} />}
    </section>
  );
}

function PantryForm({ state, item, update, onClose }: TabProps & { item: State["pantry"][number] | null; onClose: () => void }) {
  const [name, setName] = useState(item?.name ?? "");
  const [qty, setQty] = useState(item ? fmtQty(item.qty) : "1");
  const [unit, setUnit] = useState(item?.unit ?? "un");
  const [category, setCategory] = useState(item?.category ?? "Mercearia");
  const [expiry, setExpiry] = useState(item?.expiry ?? "");
  const [error, setError] = useState("");
  const inputCls = "mt-1 w-full rounded-2xl bg-[var(--bg)] px-3 py-2.5 ring-1 ring-[var(--border)]";
  return (
    <Modal title={item ? "Editar item da despensa" : "Novo item da despensa"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        const q = parseFloat(qty.replace(",", "."));
        if (!name.trim()) return setError("Escreva o nome do item.");
        if (!(q >= 0)) return setError("Informe uma quantidade válida (zero ou mais).");
        if (!unit.trim()) return setError("Informe a unidade (un, g, ml, pacote…).");
        const next = { id: item?.id ?? uid(), name: name.trim(), qty: q, unit: unit.trim(), category, expiry };
        update({ ...state, pantry: item ? state.pantry.map((p) => p.id === item.id ? next : p) : [...state.pantry, next] },
          item ? "Item da despensa atualizado." : "Item guardado na despensa.");
        onClose();
      }}>
        <label className="block text-sm font-semibold">Item<input {...FIELDS.saveState.state.pantry.name} aria-label="Nome do item da despensa" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: arroz branco" className={inputCls} /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-sm font-semibold">Quantidade<input {...FIELDS.saveState.state.pantry.qty} aria-label="Quantidade na despensa" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} className={inputCls} /></label>
          <label className="block text-sm font-semibold">Unidade<input {...FIELDS.saveState.state.pantry.unit} aria-label="Unidade na despensa" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="un, g, ml…" className={inputCls} /></label>
          <label className="block text-sm font-semibold">Categoria
            <select aria-label="Categoria na despensa" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>{MARKET_CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="block text-sm font-semibold">Validade<input {...FIELDS.saveState.state.pantry.expiry} aria-label="Data de validade" type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} className={inputCls} /></label>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-[var(--danger)]">{error}</p>}
        <button type="submit" className="w-full rounded-full bg-[var(--accent)] py-3 font-semibold text-[var(--on-accent)]">{item ? "Salvar alterações" : "Guardar na despensa"}</button>
      </form>
    </Modal>
  );
}

function PersonalizeTab({ state, update, toast, onRestore, restoring }: TabProps & { onRestore: () => void; restoring: boolean }) {
  const s = state.settings;
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [baseError, setBaseError] = useState("");
  const inputCls = "mt-1 w-full rounded-2xl bg-[var(--bg)] px-3 py-2.5 ring-1 ring-[var(--border)]";
  function patch(p: Partial<State["settings"]>, msg?: string) {
    update({ ...state, settings: { ...s, ...p } }, msg);
  }
  function fullLink(): string | null {
    const base = s.publicBaseUrl.trim();
    if (!base) return null;
    const params = new URLSearchParams();
    if (s.familyName.trim()) params.set("familia", s.familyName.trim());
    if (s.city.trim()) params.set("cidade", s.city.trim());
    params.set("cor", s.theme);
    return `${base}${base.includes("?") ? "&" : "?"}${params.toString()}`;
  }
  async function copyLink() {
    const link = fullLink();
    if (!link) { setBaseError("Preencha o link público base primeiro — sem ele, não copio só os parâmetros."); toast("Falta o link público base para gerar o link completo."); return; }
    setBaseError("");
    toast(await copyText(link) ? "Link personalizado completo copiado." : "Não consegui copiar automaticamente.");
  }
  const approachMsg = `Oi! Tudo bem? Eu monto um mini app de cardápio da semana com lista de compras automática para famílias aqui de ${s.city.trim() || "nossa cidade"} — ajuda a organizar as refeições e não esquecer nada no mercado. Posso te mostrar uma demonstração rapidinha, sem compromisso?`;
  async function copyApproach() {
    toast(await copyText(approachMsg) ? "Mensagem de abordagem copiada (sem link e sem preço)." : "Não consegui copiar automaticamente.");
  }
  async function copyDemoMsg() {
    const link = fullLink();
    const msg = link
      ? `Oi! Como combinamos, segue a demonstração do Cardápio da Semana${s.familyName.trim() ? ` feita para a ${s.familyName.trim()}` : ""}: ${link}\n\nDá uma olhada na semana, nas receitas e na lista de compras gerada sozinha. Me conta o que achou!`
      : `Oi! Como combinamos, segue a demonstração do Cardápio da Semana${s.familyName.trim() ? ` feita para a ${s.familyName.trim()}` : ""}. Dá uma olhada na semana, nas receitas e na lista de compras gerada sozinha. Me conta o que achou!`;
    toast(await copyText(msg) ? (link ? "Mensagem com link completo copiada." : "Mensagem copiada sem link (preencha o link base para incluir).") : "Não consegui copiar automaticamente.");
  }

  return (
    <section className="mt-5 space-y-4">
      <div>
        <h2 className="text-xl font-bold">Personalizar para demonstrar</h2>
        <p className="mt-1 text-sm text-[var(--dim)]">Deixe a demo com a cara da família prospectada antes de gravar ou enviar. Também aceita parâmetros de URL: <code>?familia=…&amp;cidade=…&amp;cor=verde</code>.</p>
      </div>

      <article className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)] sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Nome da família / responsável
            <input {...FIELDS.saveState.state.settings.familyName} aria-label="Nome da família ou responsável" value={s.familyName} onChange={(e) => patch({ familyName: e.target.value })} placeholder="Ex.: Família Oliveira" className={inputCls} /></label>
          <label className="block text-sm font-semibold">Cidade
            <input {...FIELDS.saveState.state.settings.city} aria-label="Cidade" value={s.city} onChange={(e) => patch({ city: e.target.value })} placeholder="Ex.: Montes Claros" className={inputCls} /></label>
        </div>
        <p className="mt-4 text-sm font-semibold">Cor do app (1 clique)</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {Object.entries(THEMES).map(([key, t]) => (
            <button key={key} aria-label={`Usar cor ${t.label}`} aria-pressed={s.theme === key}
              onClick={() => patch({ theme: key }, `Cor ${t.label} aplicada.`)}
              className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold ring-2 ${s.theme === key ? "ring-[var(--text)]" : "ring-[var(--border)]"}`}>
              <span className="h-5 w-5 rounded-full" style={{ backgroundColor: t.accent }} aria-hidden /> {t.label}
            </button>
          ))}
        </div>
        <button className="mt-5 rounded-full px-4 py-2.5 font-semibold ring-1 ring-[var(--border)]"
          onClick={() => patch({ familyName: "", city: "" }, "Personalização limpa para o próximo prospect (link base mantido).")}>
          Próximo prospect (limpar nome e cidade)
        </button>
      </article>

      <article className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)] sm:p-5">
        <h3 className="font-bold">Link público e mensagens</h3>
        <label className="mt-3 block text-sm font-semibold">Link público base (opcional)
          <input {...FIELDS.saveState.state.settings.publicBaseUrl} aria-label="Link público base" value={s.publicBaseUrl} onChange={(e) => patch({ publicBaseUrl: e.target.value })} placeholder="Cole aqui o link público desta demo" className={inputCls} /></label>
        {baseError && <p role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">{baseError}</p>}
        <p className="mt-2 break-all text-sm text-[var(--dim)]">{fullLink() ? `Link completo: ${fullLink()}` : "Sem link base, nenhum link é copiado — só as mensagens de texto."}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={copyLink} className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 font-semibold text-[var(--on-accent)]"><Link2 className="h-5 w-5" aria-hidden /> Copiar link personalizado</button>
          <button onClick={copyApproach} className="flex items-center gap-2 rounded-full px-4 py-2.5 font-semibold ring-1 ring-[var(--border)]"><MessageCircle className="h-5 w-5" aria-hidden /> Copiar abordagem (pedir permissão)</button>
          <button onClick={copyDemoMsg} className="flex items-center gap-2 rounded-full px-4 py-2.5 font-semibold ring-1 ring-[var(--border)]"><MessageCircle className="h-5 w-5" aria-hidden /> Copiar mensagem com a demo</button>
        </div>
        <div className="mt-4 space-y-3 text-sm">
          <div className="rounded-2xl bg-[var(--bg)] p-3 ring-1 ring-[var(--border)]"><p className="font-semibold">Abordagem</p><p className="mt-1 break-words text-[var(--dim)]">{approachMsg}</p></div>
        </div>
      </article>

      <article className="rounded-3xl bg-[var(--surface)] p-4 shadow-sm ring-1 ring-[var(--border)] sm:p-5">
        <h3 className="font-bold">Demonstração</h3>
        <p className="mt-1 text-sm text-[var(--dim)]">Volta tudo para os dados fictícios de exemplo (família, receitas, semana e despensa).</p>
        {confirmRestore
          ? <div className="mt-3 flex flex-wrap gap-2">
              <button disabled={restoring} onClick={() => { onRestore(); setConfirmRestore(false); }} className="rounded-full bg-[var(--danger)] px-4 py-2.5 font-semibold text-white">{restoring ? "Restaurando…" : "Confirmar: restaurar demo"}</button>
              <button onClick={() => setConfirmRestore(false)} className="rounded-full px-4 py-2.5 font-semibold ring-1 ring-[var(--border)]">Cancelar</button>
            </div>
          : <button onClick={() => setConfirmRestore(true)} className="mt-3 flex items-center gap-2 rounded-full px-4 py-2.5 font-semibold ring-1 ring-[var(--border)]"><RotateCcw className="h-5 w-5" aria-hidden /> Restaurar demo</button>}
      </article>
    </section>
  );
}
