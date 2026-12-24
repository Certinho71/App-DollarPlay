"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { formatBrl, formatUsd, usdToBrlCents } from "@/lib/money";
import { formatDuration } from "@/lib/time";

type Props = {
  /** Uma entrada por vez que a tarefa pode ser feita hoje, da que rende mais para a que rende menos. */
  tasks: { rewardMicros: number; seconds: number }[];
  minWithdrawalMicros: number;
  rate: number | null;
};

export function Earnings({ tasks, minWithdrawalMicros, rate }: Props) {
  const max = tasks.length;
  const [count, setCount] = useState(Math.min(10, max));

  const { perDay, seconds } = useMemo(
    () =>
      tasks.slice(0, count).reduce(
        (sum, task) => ({
          perDay: sum.perDay + task.rewardMicros,
          seconds: sum.seconds + task.seconds,
        }),
        { perDay: 0, seconds: 0 },
      ),
    [tasks, count],
  );
  const perMonth = perDay * 30;
  const daysToWithdraw = Math.ceil(minWithdrawalMicros / perDay);

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
      <div>
        <div className="flex items-baseline justify-between gap-4">
          <label htmlFor="tarefas-por-dia" className="text-lg font-semibold">
            Tarefas por dia
          </label>
          <output htmlFor="tarefas-por-dia" className="num text-lg">
            {count} de {max}
          </output>
        </div>
        <input
          id="tarefas-por-dia"
          type="range"
          min={1}
          max={max}
          value={count}
          onChange={(event) => setCount(Number(event.target.value))}
          className="deslizante mt-2"
          style={{ "--parte": `${max > 1 ? ((count - 1) / (max - 1)) * 100 : 100}%` } as CSSProperties}
        />
        <p className="mt-3 text-white/80">
          São {formatDuration(seconds)} do seu dia. O limite de {max} é o que cada pessoa consegue fazer com as
          tarefas abertas hoje.
        </p>
      </div>

      <dl className="grid content-start gap-6 sm:grid-cols-2 sm:gap-x-10">
        <div className="sm:col-span-2">
          <dt className="text-white/80">Em 30 dias</dt>
          <dd className="largo num mt-1 text-[clamp(2.6rem,7vw,4.25rem)] leading-none font-extrabold text-via">
            {formatUsd(perMonth, 2)}
          </dd>
          {rate ? (
            <dd className="mt-3 text-lg">
              Cerca de {formatBrl(usdToBrlCents(perMonth, rate))} na cotação de hoje.
            </dd>
          ) : null}
        </div>
        <div className="border-t border-white/20 pt-4">
          <dt className="text-white/80">Por dia</dt>
          <dd className="num mt-0.5 text-2xl font-bold">{formatUsd(perDay)}</dd>
        </div>
        <div className="border-t border-white/20 pt-4">
          <dt className="text-white/80">Até o primeiro saque</dt>
          <dd className="num mt-0.5 text-2xl font-bold">
            {daysToWithdraw === 1 ? "1 dia" : `${daysToWithdraw} dias`}
          </dd>
        </div>
      </dl>
    </div>
  );
}
