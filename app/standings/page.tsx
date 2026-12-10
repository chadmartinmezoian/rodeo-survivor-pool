import { getPool, getWeekGames } from '@/lib/data';
import { getSession } from '@/lib/session';
import { statusOf, sortForGrid, groupByStatus, weeksSurvived } from '@/lib/survivor';
import { TEAMS } from '@/lib/nfl';
import { deadlineLabel } from '@/lib/schedule';

export const dynamic = 'force-dynamic';

const cityOf = (code: string) => TEAMS.find(t => t.code === code)?.city ?? code;

export default async function StandingsPage() {
  const session = await getSession();
  const { settings, players, week } = await getPool();
  const viewer = players.find(p => p.id === session?.playerId);
  // Resolve commissioner access from the signed session and database.
  const isChad = viewer?.name === 'Chad Mezoian' && viewer.is_commissioner;
  const weeks = Array.from({ length: settings.current_week }, (_, i) => i + 1);
  const gamesByWeek = await Promise.all(weeks.map(w => getWeekGames(w)));
  const now = Date.now();
  const rows = sortForGrid(players);
  const g = groupByStatus(players);
  // groupByStatus folds one-loss players into "alive" — true by the rules, but
  // on the grid their cell is red and the header read "0 eliminated", which
  // looks broken. Count them on their own line instead.
  const byStatus = (s: string) => players.filter(p => statusOf(p) === s).length;

  return (
    <div style={{ paddingTop: 26 }}>
      <p className="kicker" style={{ color: 'var(--color-accent-300)', margin: 0 }}>The sheet · Week {settings.current_week}</p>
      <h1 style={{ margin: '4px 0 18px' }}>Picks Grid</h1>

      <div className="grid-cards cols-4" style={{ marginBottom: 24 }}>
        {[
          ['Still alive', byStatus('alive')],
          ['Took a loss', byStatus('buyback')],
          ['Second life', g.second.length],
          ['Eliminated', g.eliminated.length]
        ].map(([label, n]) => (
          <div key={String(label)} className="card elev-sm">
            <div className="bignum">{n}</div>
            <div className="text-muted" style={{ fontSize: 12 }}>{label}</div>
          </div>
        ))}
      </div>

      {isChad && (
        <div className="card elev-sm" style={{ marginBottom: 16, borderColor: 'var(--color-accent-300)' }}>
          <span className="card-kicker">Commissioner preview</span>
          <p className="card-body" style={{ margin: 0 }}>
            You can see Week {settings.current_week} picks early. Other players can see their own picks; all other selections stay hidden until kickoff.
          </p>
        </div>
      )}

      {!isChad && (
        <div className="card elev-sm" style={{ marginBottom: 16, borderColor: 'var(--color-accent-300)' }}>
          <span className="card-kicker">Week {settings.current_week} pick visibility</span>
          <p className="card-body" style={{ margin: 0 }}>
            Other players' picks are revealed at their scheduled kickoff. Refresh to see updates. {deadlineLabel(week)}.
          </p>
        </div>
      )}

      <div className="scrollx card elev-md" style={{ padding: 12 }}>
        {/* Early in the season the full city names fit on a phone; once the
            grid gets wide they'd force a long sideways scroll, so past week 6
            phones fall back to the 3-letter codes. */}
        <table className={'grid-t' + (weeks.length > 6 ? ' compact' : '')}>
          <thead>
            <tr>
              <th className="n">Player</th>
              {weeks.map(w => <th key={w}>{w}</th>)}
              <th>W</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(p => {
              const status = statusOf(p);
              const out = status === 'eliminated';
              return (
                <tr key={p.id} className={out ? 'out' : ''}>
                  <td className="n">
                    {p.name}
                    {status === 'second' && <span className="tag tag-accent" style={{ marginLeft: 6 }}>2nd</span>}
                  </td>
                  {weeks.map(w => {
                    const pick = p.picks.find(x => x.week === w);
                    if (!pick) return <td key={w} className="c-none" />;
                    const game = gamesByWeek[w - 1]?.find(
                      g => g.home === pick.team || g.away === pick.team
                    ) as ({ kickoff?: string | null } | undefined);
                    const kickoffPassed = Boolean(game?.kickoff && now >= Date.parse(game.kickoff));
                    const canSeePick = isChad || p.id === viewer?.id ||
                      pick.result === 'won' || pick.result === 'lost' || kickoffPassed;
                    if (!canSeePick) return <td key={w} className="c-none" aria-label="Hidden pick">🔒</td>;
                    const cls = pick.result === 'won' ? 'c-win' : pick.result === 'lost' ? 'c-loss' : 'c-pend';
                    return (
                      <td key={w} className={cls}>
                        <span className="cityname">{cityOf(pick.team)}</span>
                        <span className="codename">{pick.team}</span>
                      </td>
                    );
                  })}
                  <td>{weeksSurvived(p)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="row wrap" style={{ gap: 12, marginTop: 14, fontSize: 12 }}>
        <span className="row" style={{ gap: 6 }}><i className="c-win" style={{ width: 16, height: 16, borderRadius: 5, display: 'inline-block' }} /> Won</span>
        <span className="row" style={{ gap: 6 }}><i className="c-loss" style={{ width: 16, height: 16, borderRadius: 5, display: 'inline-block' }} /> Lost</span>
        <span className="row" style={{ gap: 6 }}><i className="c-pend" style={{ width: 16, height: 16, borderRadius: 5, display: 'inline-block' }} /> Pending</span>
        <span>🔒 Hidden until kickoff</span>
      </div>
    </div>
  );
}
