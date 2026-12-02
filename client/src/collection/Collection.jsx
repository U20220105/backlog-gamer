import { useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { ResourceState, useResource } from "@/lib/resource";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

import { MediaPanel, TagsInput } from "./MediaPanel";

export function Cover({ image, name }) {
  const [failedUrl, setFailedUrl] = useState("");
  if (image?.url && failedUrl !== image.url)
    return (
      <img
        className="game-cover actual-cover"
        src={image.url}
        alt={`Portada de ${name}`}
        onError={() => setFailedUrl(image.url)}
      />
    );
  return (
    <div className="game-cover" role="img" aria-label="Portada de reemplazo">
      <span aria-hidden="true">◇</span>
      <small>BACKLOG / SIN PORTADA</small>
    </div>
  );
}
const filters = ["q", "platform", "genre", "state"];
const states = ["Pendiente", "Jugando", "Terminado"];

function CollectionFilters({ params, apply, clear }) {
  const catalogs = useResource("/catalogs");
  if (!catalogs.data) return <ResourceState resource={catalogs} />;
  const fields = [
    ["platform", "Plataforma", catalogs.data.platforms],
    ["genre", "Género", catalogs.data.genres],
    ["state", "Estado", states.map((name) => ({ id: name, name }))],
  ];
  return (
    <form
      className="collection-filters"
      aria-label="Explorar colección"
      onSubmit={(event) => {
        event.preventDefault();
        apply(new FormData(event.currentTarget));
      }}
    >
      <label>
        Buscar por nombre
        <Input
          type="search"
          name="q"
          placeholder="Buscar videojuego"
          maxLength={120}
          defaultValue={params.get("q") || ""}
        />
      </label>
      {fields.map(([key, label, options]) => (
        <label key={key}>
          {label}
          <select name={key} defaultValue={params.get(key) || ""}>
            <option value="">Cualquiera</option>
            {options.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      ))}
      <div className="filter-actions">
        <Button type="submit">Aplicar filtros</Button>
        <Button
          variant="outline"
          type="button"
          onClick={(event) => {
            event.currentTarget.form.reset();
            clear();
          }}
        >
          Limpiar
        </Button>
      </div>
    </form>
  );
}

export function Collection() {
  const [params, setParams] = useSearchParams();
  const selected = new URLSearchParams();
  for (const key of filters) {
    if (params.get(key)) selected.set(key, params.get(key));
  }
  const query = new URLSearchParams(selected);
  query.set("page", params.get("page") || "1");
  const resource = useResource(`/games?${query}`);
  const filtered = selected.size > 0;
  function apply(formData) {
    const next = new URLSearchParams();
    for (const key of filters) {
      const value = formData.get(key).trim();
      if (value) next.set(key, value);
    }
    setParams(next);
  }
  function goToPage(page) {
    const next = new URLSearchParams(selected);
    next.set("page", String(page));
    setParams(next);
  }
  const location = useLocation();
  return (
    <>
      <p className="eyebrow">TUS JUEGOS / TU PROGRESO</p>
      <div className="page-heading">
        <h1>Mi colección</h1>
        <Button asChild>
          <Link to="/coleccion/nuevo">Agregar juego</Link>
        </Button>
      </div>
      <CollectionFilters
        key={selected.toString()}
        params={selected}
        apply={apply}
        clear={() => setParams({})}
      />
      {location.state?.message && (
        <p role="status" className="success">
          {location.state.message}
        </p>
      )}
      {!resource.data ? (
        <ResourceState resource={resource} />
      ) : (
        <>
          <p className="muted">
            {resource.data.total} {resource.data.total === 1 ? "juego" : "juegos"}{" "}
            {filtered
              ? resource.data.total === 1
                ? "encontrado"
                : "encontrados"
              : "en tu colección"}
          </p>
          {resource.data.items.length === 0 ? (
            <Card className="empty-card">
              <CardContent>
                <h2>
                  {resource.data.total
                    ? "No hay registros en esta página"
                    : filtered
                      ? "Sin coincidencias"
                      : "Tu backlog está vacío"}
                </h2>
                <p className="muted">
                  {resource.data.total
                    ? "Vuelve a la primera página para consultar tu colección."
                    : filtered
                      ? "Prueba con otro nombre o cambia los filtros."
                      : "Agrega tu primer juego y empieza a llevar tu backlog."}
                </p>
                {resource.data.total ? (
                  <Button onClick={() => goToPage(1)}>Primera página</Button>
                ) : filtered ? (
                  <Button onClick={() => setParams({})}>Quitar filtros</Button>
                ) : (
                  <Button asChild>
                    <Link to="/coleccion/nuevo">Agregar mi primer juego</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="collection-grid">
              {resource.data.items.map((item) => (
                <Link className="game-card" to={`/coleccion/${item.id}`} key={item.id}>
                  <Cover image={item.cover} name={item.name} />
                  <div className="game-card-body">
                    <span className="state-badge">{item.state}</span>
                    <h2>{item.name}</h2>
                    <p className="muted">
                      {item.platform?.name} · {item.genre?.name}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
          {resource.data.pages > 1 && (
            <div className="pagination" aria-label="Páginas de la colección">
              <Button
                variant="outline"
                disabled={resource.data.page <= 1}
                onClick={() => goToPage(resource.data.page - 1)}
              >
                Anterior
              </Button>
              <span>
                Página {resource.data.page} de {resource.data.pages}
              </span>
              <Button
                variant="outline"
                disabled={resource.data.page >= resource.data.pages}
                onClick={() => goToPage(resource.data.page + 1)}
              >
                Siguiente
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
export function GameDetail() {
  const location = useLocation();
  const { id } = useParams();
  const resource = useResource(`/games/${id}`);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  async function remove() {
    setBusy(true);
    setError("");
    try {
      await api(`/games/${id}`, { method: "DELETE" });
      navigate("/coleccion", { replace: true, state: { message: "Juego eliminado." } });
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }
  if (!resource.data) return <ResourceState resource={resource} />;
  const item = resource.data.game;
  return (
    <>
      <Link className="text-link" to="/coleccion">
        Volver a mi colección
      </Link>
      {location.state?.message && (
        <p role="status" className="success">
          {location.state.message}
        </p>
      )}
      <div className="detail-grid">
        <Cover image={item.cover} name={item.name} />
        <section>
          <p className="eyebrow">DETALLE DEL JUEGO</p>
          <h1>{item.name}</h1>
          <span className="state-badge">{item.state}</span>
          <dl>
            <dt>Plataforma</dt>
            <dd>{item.platform?.name}</dd>
            <dt>Género</dt>
            <dd>{item.genre?.name}</dd>
            <dt>Horas jugadas</dt>
            <dd>{item.hours ?? 0} h</dd>
            <dt>Descripción</dt>
            <dd>{item.description || "Sin descripción."}</dd>
            <dt>Notas</dt>
            <dd>{item.notes || "Sin notas."}</dd>
          </dl>
          <div className="actions">
            <Button asChild>
              <Link to={`/coleccion/${id}/editar`}>Editar juego</Link>
            </Button>
            <Button variant="outline" onClick={() => setConfirming(true)}>
              Eliminar juego
            </Button>
          </div>
          {confirming && (
            <section className="delete-confirmation" aria-label="Confirmar eliminación">
              <h2>¿Eliminar este juego?</h2>
              <p>Se eliminará «{item.name}». Esta acción no se puede deshacer.</p>
              <div className="actions">
                <Button variant="destructive" disabled={busy} onClick={remove}>
                  {busy ? "Eliminando…" : "Confirmar eliminación"}
                </Button>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setConfirming(false);
                    setError("");
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </section>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </section>
      </div>
      <div className="tags">
        {item.tags?.map((tag) => (
          <span key={tag}>{tag}</span>
        ))}
      </div>
      <MediaPanel
        item={{ ...item, gallery: item.gallery || [] }}
        onChange={(game) => resource.setData({ game })}
      />
    </>
  );
}
export function GameFormPage() {
  const { id } = useParams();
  const options = useResource("/catalogs");
  const record = useResource(id ? `/games/${id}` : null);
  if (!options.data) return <ResourceState resource={options} />;
  if (id && !record.data) return <ResourceState resource={record} />;
  return (
    <GameForm
      key={id || "new"}
      id={id}
      catalogs={options.data}
      initial={id ? record.data.game : null}
    />
  );
}
function GameForm({ id, catalogs, initial }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const unavailable = !catalogs.platforms.length || !catalogs.genres.length;
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const body = { ...Object.fromEntries(form), tags: form.getAll("tags") };
    try {
      const result = await api(id ? `/games/${id}` : "/games", {
        method: id ? "PUT" : "POST",
        body,
      });
      navigate(`/coleccion/${result.game.id}`, {
        replace: true,
        state: { message: id ? "Juego actualizado." : "Juego creado." },
      });
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }
  return (
    <>
      <p className="eyebrow">TU SIGUIENTE JUEGO</p>
      <h1>{id ? "Editar juego" : "Agregar juego"}</h1>
      <p className="muted">Nombre, plataforma, género y estado son obligatorios.</p>
      {unavailable && (
        <p role="alert" className="error">
          Los catálogos todavía no están disponibles. Ejecuta la carga inicial del servidor y
          recarga esta página.
        </p>
      )}
      <form className="game-form" onSubmit={submit}>
        <fieldset disabled={busy || unavailable}>
          <div className="field">
            <Label htmlFor="name">Título</Label>
            <Input
              id="name"
              name="name"
              required
              maxLength={120}
              defaultValue={initial?.name || ""}
            />
          </div>
          <div className="form-row">
            {[
              ["platform", "Plataforma", catalogs.platforms],
              ["genre", "Género", catalogs.genres],
            ].map(([name, label, items]) => (
              <div className="field" key={name}>
                <Label htmlFor={name}>{label}</Label>
                <select id={name} name={name} required defaultValue={initial?.[name]?.id || ""}>
                  <option value="" disabled>
                    Selecciona una opción
                  </option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <div className="field">
            <Label htmlFor="state">Estado</Label>
            <select id="state" name="state" defaultValue={initial?.state || "Pendiente"} required>
              {["Pendiente", "Jugando", "Terminado"].map((state) => (
                <option key={state}>{state}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <Label htmlFor="hours">Horas jugadas</Label>
            <Input
              id="hours"
              name="hours"
              type="number"
              min={0}
              max={100000}
              step="0.5"
              defaultValue={initial?.hours ?? 0}
            />
          </div>
          {[
            ["description", "Descripción"],
            ["notes", "Notas"],
          ].map(([name, label]) => (
            <div className="field" key={name}>
              <Label htmlFor={name}>{label} (opcional)</Label>
              <textarea
                id={name}
                name={name}
                maxLength={1000}
                rows={4}
                defaultValue={initial?.[name] || ""}
              />
              <small className="muted">Hasta 1000 caracteres.</small>
            </div>
          ))}
          <TagsInput initial={initial?.tags || []} />
        </fieldset>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="actions">
          <Button type="submit" disabled={busy || unavailable}>
            {busy ? "Guardando…" : "Guardar juego"}
          </Button>
          <Button variant="outline" asChild>
            <Link to={id ? `/coleccion/${id}` : "/coleccion"}>Cancelar</Link>
          </Button>
        </div>
      </form>
    </>
  );
}
