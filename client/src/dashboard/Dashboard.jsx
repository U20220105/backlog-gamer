import { Link } from "react-router";
import { Bar, BarChart, CartesianGrid, Pie, PieChart, XAxis, YAxis } from "recharts";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { ResourceState, useResource } from "@/lib/resource";

const status = {
  armado: { label: "Terminado", summary: "Terminados", color: "#51d9aa" },
  progreso: { label: "Jugando", summary: "Jugando", color: "#f9bd6b" },
  pendiente: { label: "Pendiente", summary: "Pendiente", color: "#82adff" },
};
const platformConfig = { count: { label: "Juegos", color: "#82adff" } };

function DashboardCharts({ byState, byPlatform }) {
  const distribution = Object.entries(status).map(([key, { label, color }]) => ({
    key,
    name: label,
    fill: color,
    count: byState[label],
  }));
  return (
    <div className="dashboard-charts">
      <Card>
        <CardHeader>
          <h2>Distribución por estado</h2>
        </CardHeader>
        <CardContent>
          <ChartContainer config={status} className="dashboard-donut">
            <PieChart accessibilityLayer>
              <ChartTooltip content={<ChartTooltipContent nameKey="key" hideLabel />} />
              <Pie
                data={distribution}
                dataKey="count"
                nameKey="name"
                innerRadius="58%"
                outerRadius="88%"
                stroke="none"
                isAnimationActive={false}
              />
            </PieChart>
          </ChartContainer>
          <ul className="dashboard-legend">
            {distribution.map(({ key, name, count, fill }) => (
              <li key={key}>
                <span style={{ backgroundColor: fill }} aria-hidden="true" />
                {name} <strong>{count}</strong>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <h2>Juegos por plataforma</h2>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={platformConfig}
            className="dashboard-bars"
            style={{ height: Math.max(210, byPlatform.length * 34 + 44) }}
          >
            <BarChart accessibilityLayer layout="vertical" data={byPlatform} margin={{ right: 12 }}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fill: "#a5a7ae" }} />
              <YAxis
                tick={{ fill: "#a5a7ae" }}
                type="category"
                dataKey="name"
                width={120}
                interval={0}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar
                dataKey="count"
                fill="var(--color-count)"
                radius={[0, 4, 4, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ChartContainer>
          <ul className="sr-only" aria-label="Recuentos por plataforma">
            {byPlatform.map(({ name, count }) => (
              <li key={name}>
                {name} · {count}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const resource = useResource("/dashboard");
  const { data } = resource;
  return (
    <>
      <p className="eyebrow">DASHBOARD</p>
      <div className="page-heading">
        <h1>Hola, {user.username}.</h1>
        <Button asChild>
          <Link to="/coleccion">Ver mi colección</Link>
        </Button>
      </div>
      {!data ? (
        <ResourceState resource={resource} />
      ) : data.total === 0 ? (
        <Card className="empty-card">
          <CardContent>
            <h2>Tu colección está vacía</h2>
            <p className="muted">
              Agrega tu primer juego para ver aquí el resumen de tu colección.
            </p>
            <Button asChild>
              <Link to="/coleccion/nuevo">Agregar mi primer juego</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="dashboard">
          <section className="dashboard-totals" aria-label="Resumen de la colección">
            <Card>
              <CardContent>
                <p>Total de juegos</p>
                <strong>{data.total}</strong>
              </CardContent>
            </Card>
            {Object.entries(status).map(([key, { label, summary, color }]) => (
              <Card key={key}>
                <CardContent>
                  <p>{summary}</p>
                  <strong style={{ color }}>{data.byState[label]}</strong>
                </CardContent>
              </Card>
            ))}
            <Card>
              <CardContent>
                <p>Horas jugadas</p>
                <strong>{Number(data.totalHours || 0).toFixed(1)}</strong>
              </CardContent>
            </Card>
          </section>
          <DashboardCharts byState={data.byState} byPlatform={data.byPlatform} />
          <Card>
            <CardHeader>
              <h2>Registros recientes</h2>
            </CardHeader>
            <CardContent>
              <ul className="recent-game">
                {data.recent.map(({ id, name, state }) => (
                  <li key={id}>
                    <Link to={`/coleccion/${id}`}>{name}</Link>
                    <span className="state-badge">{state}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
