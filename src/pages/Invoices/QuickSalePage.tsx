import { useLiveQuery } from "dexie-react-hooks";
import {
  CircleCheck,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { Link as RouterLink } from "react-router";
import { EmptyState } from "../../components/common/EmptyState";
import { SectionCard } from "../../components/common/SectionCard";
import { ItemThumb } from "../../components/invoice/ItemThumb";
import { SalesTabs } from "../../components/invoice/SalesTabs";
import { db } from "../../database/db";
import { useDefaultCurrency } from "../../hooks/useDefaultCurrency";
import { useLanguage } from "../../hooks/useLanguage";
import { createQuickSale, lineTotal } from "../../services/invoiceService";
import { getSetting } from "../../services/settingsService";
import type { CatalogItem } from "../../types/database";
import type { Currency } from "../../types/finance";
import { toISODate } from "../../utils/date";
import { getErrorMessage } from "../../utils/errorMessage";
import { createId } from "../../utils/id";
import {
  convertWithRate,
  formatMoney,
  parseAmountInput,
} from "../../utils/money";
import { inputClass, labelClass } from "../Transactions/TransactionFormPage";

type CartLine = {
  id: string;
  name: string;
  details: string;
  catalogId?: string;
  quantity: number;
  priceMinor: number;
};

const lastAccountKey = (currency: Currency) =>
  `myfinance.quickSaleAccount.${currency}`;

// Quick sale: for a shop with many small sales a day.
// Tap items -> choose Cash / ABA -> "Complete sale". The money is added to the account at once.
export function QuickSalePage() {
  const { t, language } = useLanguage();
  const qs = t.quickSale;
  const [defaultCurrency] = useDefaultCurrency();
  const [chosenCurrency, setCurrency] = useState<Currency | null>(null);
  const [today] = useState(() => toISODate(new Date()));
  const [date, setDate] = useState(today);
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discountText, setDiscountText] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [chosenAccount, setAccount] = useState("");
  const [chosenCategory, setCategory] = useState("");
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ id: string; text: string } | null>(null);

  const data = useLiveQuery(async () => ({
    catalog: await db.catalog_items.orderBy("name").toArray(),
    customers: await db.customers.orderBy("name").toArray(),
    accounts: (await db.accounts.orderBy("sortOrder").toArray()).filter(
      (account) => account.status === "active",
    ),
    categories: (await db.categories.orderBy("sortOrder").toArray()).filter(
      (category) => category.type === "income" && category.status === "active",
    ),
    rate: await getSetting("exchangeRateKhrPerUsd"),
  }));
  if (!data) return null;

  const currency = chosenCurrency ?? defaultCurrency;
  const money = (minor: number) => formatMoney(minor, currency);
  const accounts = data.accounts.filter(
    (account) => account.currency === currency,
  );
  const remembered = localStorage.getItem(lastAccountKey(currency));
  const accountId =
    accounts.find((account) => account.id === chosenAccount)?.id ??
    accounts.find((account) => account.id === remembered)?.id ??
    accounts[0]?.id ??
    "";
  const categoryId =
    chosenCategory ||
    (
      data.categories.find(
        (category) => category.nameEn === "Business Income",
      ) ?? data.categories[0]
    )?.id ||
    "";

  // Price in the sale currency; another currency only with the rate saved in Settings.
  const priceOf = (item: CatalogItem) =>
    item.currency === currency
      ? item.priceMinor
      : data.rate
        ? convertWithRate(item.priceMinor, item.currency, currency, data.rate)
        : null;

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? data.catalog.filter((item) =>
        `${item.name} ${item.description ?? ""}`.toLowerCase().includes(needle),
      )
    : data.catalog;

  function add(line: Omit<CartLine, "id" | "quantity">) {
    setDone(null);
    setCart((current) => {
      const same = current.find(
        (row) => row.name === line.name && row.priceMinor === line.priceMinor,
      );
      if (same)
        return current.map((row) =>
          row === same ? { ...row, quantity: row.quantity + 1 } : row,
        );
      return [...current, { ...line, id: createId(), quantity: 1 }];
    });
  }
  const changeQuantity = (id: string, by: number) =>
    setCart((current) =>
      current
        .map((row) =>
          row.id === id ? { ...row, quantity: row.quantity + by } : row,
        )
        .filter((row) => row.quantity > 0),
    );

  function addCustom() {
    const priceMinor = parseAmountInput(
      customPrice.replace(/[\s,]/g, ""),
      currency,
    );
    if (!customName.trim() || priceMinor === null) {
      setError(t.errors.invalidAmount);
      return;
    }
    setError("");
    add({ name: customName.trim(), details: "", priceMinor });
    setCustomName("");
    setCustomPrice("");
  }

  const subtotal = cart.reduce(
    (sum, row) =>
      sum +
      lineTotal({ quantity: row.quantity, unitPriceMinor: row.priceMinor }),
    0,
  );
  const discountClean = discountText.replace(/[\s,]/g, "");
  const discount =
    discountClean === "" ? 0 : parseAmountInput(discountClean, currency);
  const total = Math.max(0, subtotal - (discount ?? 0));
  const itemCount = cart.reduce((sum, row) => sum + row.quantity, 0);

  async function complete() {
    setError("");
    if (discount === null || discount > subtotal) {
      setError(t.errors.invalidAmount);
      return;
    }
    setBusy(true);
    try {
      const id = await createQuickSale({
        customerId: customerId || null,
        currency,
        items: cart.map((row) => ({
          id: row.id,
          description: row.name,
          details: row.details,
          ...(row.catalogId ? { catalogId: row.catalogId } : {}),
          quantity: row.quantity,
          unitPriceMinor: row.priceMinor,
        })),
        discountMinor: discount,
        accountId,
        categoryId,
        date,
      });
      localStorage.setItem(lastAccountKey(currency), accountId);
      const invoice = await db.invoices.get(id);
      const account = accounts.find((item) => item.id === accountId);
      setDone({
        id,
        text: qs.saved
          .replace("{number}", invoice?.number ?? "")
          .replace("{amount}", money(total))
          .replace("{account}", account?.name ?? ""),
      });
      setCart([]);
      setDiscountText("");
      setCustomerId("");
    } catch (caught) {
      setError(getErrorMessage(caught, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-20 lg:pb-0">
      <SalesTabs />

      {done && (
        <div className="flex flex-col gap-3 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-800 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 font-semibold">
            <CircleCheck className="h-5 w-5 shrink-0" />
            {done.text}
          </p>
          <div className="flex gap-2">
            <RouterLink
              to={`/invoices/${done.id}`}
              className="rounded-xl border border-green-300 bg-white px-4 py-2 text-center font-medium hover:bg-green-100"
            >
              {qs.receipt}
            </RouterLink>
            <button
              type="button"
              onClick={() => setDone(null)}
              aria-label={t.nav.close}
              className="rounded-xl px-2 hover:bg-green-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem] lg:items-start">
        {/* Items to tap */}
        <SectionCard
          title={qs.items}
          action={
            <div className="grid w-36 shrink-0 grid-cols-2 gap-1 rounded-xl border border-slate-200 p-1">
              {(["USD", "KHR"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  disabled={cart.length > 0}
                  onClick={() => setCurrency(code)}
                  className={`rounded-lg py-1 text-xs font-semibold transition disabled:cursor-not-allowed ${
                    currency === code
                      ? "bg-primary text-white"
                      : "text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  }`}
                >
                  {code === "USD" ? "$ USD" : "៛ KHR"}
                </button>
              ))}
            </div>
          }
        >
          {data.catalog.length === 0 ? (
            <EmptyState icon={ShoppingCart} message={qs.noItems}>
              <RouterLink
                to="/invoices/items"
                className="text-sm font-medium text-primary"
              >
                {t.items.add} →
              </RouterLink>
            </EmptyState>
          ) : (
            <>
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  aria-label={t.items.search}
                  placeholder={t.items.search}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className={`${inputClass} pl-9`}
                />
              </div>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                {shown.map((item) => {
                  const price = priceOf(item);
                  const inCart =
                    cart.find((row) => row.catalogId === item.id)?.quantity ??
                    0;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        disabled={price === null}
                        onClick={() =>
                          price !== null &&
                          add({
                            name: item.name,
                            details: item.description ?? "",
                            catalogId: item.id,
                            priceMinor: price,
                          })
                        }
                        className={`relative flex h-full w-full flex-col items-center gap-2 rounded-xl border p-3 text-center transition active:scale-95 disabled:opacity-40 ${
                          inCart
                            ? "border-primary bg-primary/5"
                            : "border-slate-200 hover:border-primary"
                        }`}
                      >
                        {inCart > 0 && (
                          <span className="absolute top-1.5 right-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-white">
                            {inCart}
                          </span>
                        )}
                        <ItemThumb item={item} size="h-16 w-16" />
                        <span className="line-clamp-2 text-sm font-medium">
                          {item.name}
                        </span>
                        <span className="text-sm font-bold text-primary tabular-nums">
                          {price === null
                            ? formatMoney(item.priceMinor, item.currency)
                            : money(price)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {/* An item that is not in the library */}
          <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row">
            <input
              aria-label={qs.otherItem}
              placeholder={qs.otherItem}
              value={customName}
              onChange={(event) => setCustomName(event.target.value)}
              className={inputClass}
            />
            <div className="flex gap-2">
              <input
                aria-label={t.invoices.price}
                inputMode="decimal"
                placeholder={currency === "USD" ? "0.00" : "0"}
                value={customPrice}
                onChange={(event) => setCustomPrice(event.target.value)}
                className={`${inputClass} sm:w-28`}
              />
              <button
                type="button"
                onClick={addCustom}
                className="flex shrink-0 items-center gap-1 rounded-xl border border-slate-300 px-3 text-sm font-medium text-primary hover:border-primary"
              >
                <Plus className="h-4 w-4" />
                {qs.add}
              </button>
            </div>
          </div>
        </SectionCard>

        {/* The cart */}
        <div id="quick-sale-cart" className="scroll-mt-24">
          <SectionCard
            title={qs.cart}
            subtitle={qs.itemCount.replace("{n}", String(itemCount))}
            className="lg:sticky lg:top-24"
          >
            {cart.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                {qs.emptyCart}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {cart.map((row) => (
                  <li key={row.id} className="flex items-center gap-2 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{row.name}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {money(row.priceMinor)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={qs.less}
                        onClick={() => changeQuantity(row.id, -1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:border-primary"
                      >
                        {row.quantity === 1 ? (
                          <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        ) : (
                          <Minus className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <span className="w-7 text-center text-sm font-semibold tabular-nums">
                        {row.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={qs.more}
                        onClick={() => changeQuantity(row.id, 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 hover:border-primary"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="w-20 text-right text-sm font-semibold tabular-nums">
                      {money(
                        lineTotal({
                          quantity: row.quantity,
                          unitPriceMinor: row.priceMinor,
                        }),
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="qs-discount" className={labelClass}>
                    {t.invoices.discount}
                  </label>
                  <input
                    id="qs-discount"
                    inputMode="decimal"
                    placeholder="0"
                    value={discountText}
                    onChange={(event) => setDiscountText(event.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="qs-date" className={labelClass}>
                    {qs.date}
                  </label>
                  <input
                    id="qs-date"
                    type="date"
                    value={date}
                    max={today}
                    onChange={(event) => setDate(event.target.value || today)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="qs-customer" className={labelClass}>
                  {t.invoices.customer}
                </label>
                <select
                  id="qs-customer"
                  value={customerId}
                  onChange={(event) => setCustomerId(event.target.value)}
                  className={inputClass}
                >
                  <option value="">{qs.walkIn}</option>
                  {data.customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className={labelClass}>{qs.paidTo}</span>
                {accounts.length === 0 ? (
                  <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
                    {t.invoices.noAccountInCurrency.replace(
                      "{currency}",
                      currency,
                    )}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {accounts.map((account) => (
                      <button
                        key={account.id}
                        type="button"
                        onClick={() => setAccount(account.id)}
                        className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                          account.id === accountId
                            ? "border-primary bg-primary text-white"
                            : "border-slate-300 text-slate-700 hover:border-primary"
                        }`}
                      >
                        {account.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label htmlFor="qs-category" className={labelClass}>
                  {t.invoices.paidCategory}
                </label>
                <select
                  id="qs-category"
                  value={categoryId}
                  onChange={(event) => setCategory(event.target.value)}
                  className={inputClass}
                >
                  {data.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {language === "km" ? category.nameKm : category.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              <dl className="space-y-1 text-sm">
                {(discount ?? 0) > 0 && (
                  <div className="flex justify-between text-slate-500">
                    <dt>{t.invoices.subtotal}</dt>
                    <dd className="tabular-nums">{money(subtotal)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-xl font-bold">
                  <dt>{t.invoices.total}</dt>
                  <dd className="text-primary tabular-nums">{money(total)}</dd>
                </div>
              </dl>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
                >
                  {error}
                </p>
              )}
              <button
                type="button"
                disabled={
                  busy || cart.length === 0 || !accountId || !categoryId
                }
                onClick={() => void complete()}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 py-3.5 text-base font-bold text-white shadow-sm hover:bg-green-700 disabled:opacity-40"
              >
                <CircleCheck className="h-5 w-5" />
                {qs.complete}
              </button>
            </div>
          </SectionCard>
        </div>
      </div>

      {/* Phones: the cart is below the items, so show the total at the bottom with a button to go to it. */}
      {cart.length > 0 && (
        <button
          type="button"
          onClick={() =>
            document
              .getElementById("quick-sale-cart")
              ?.scrollIntoView({ behavior: "smooth" })
          }
          className="fixed inset-x-4 bottom-24 z-30 flex items-center justify-between rounded-2xl bg-green-600 px-4 py-3 text-white shadow-lg lg:hidden"
        >
          <span className="text-sm font-medium">
            {qs.itemCount.replace("{n}", String(itemCount))}
          </span>
          <span className="flex items-center gap-2 text-base font-bold tabular-nums">
            {money(total)}
            <ShoppingCart className="h-5 w-5" />
          </span>
        </button>
      )}
    </div>
  );
}
