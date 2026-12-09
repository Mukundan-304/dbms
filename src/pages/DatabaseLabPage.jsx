import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, Check, CircleHelp, Code2, Database, GitBranch, Layers3, Link as LinkIcon, Pencil, Play, Plus, RotateCcw, Save, Search, ShieldCheck, Sparkles, Table2, Terminal, Trash2, Waypoints, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';

const tabs = [
  { id: 'schema', label: 'Schema', icon: Table2 },
  { id: 'table-data', label: 'Table data', icon: Database },
  { id: 'diagram', label: 'ER diagram', icon: Waypoints },
  { id: 'queries', label: 'Query explorer', icon: Code2 },
  { id: 'joins', label: 'Joins', icon: GitBranch },
  { id: 'normalization', label: 'Normalization', icon: Layers3 },
  { id: 'transactions', label: 'Transactions', icon: RotateCcw },
  { id: 'triggers', label: 'Triggers', icon: Sparkles },
  { id: 'procedures', label: 'Procedures', icon: Terminal },
  { id: 'constraints', label: 'Constraints', icon: ShieldCheck },
  { id: 'indexes', label: 'Indexes & EXPLAIN', icon: Search },
  { id: 'mongodb', label: 'MongoDB CRUD', icon: Database },
];

const entities = [
  { name: 'customers', color: 'entity-blue' },
  { name: 'bookings', color: 'entity-purple' },
  { name: 'vehicle_types', color: 'entity-blue' },
  { name: 'locations', color: 'entity-green' },
  { name: 'driver_assignments', color: 'entity-amber' },
  { name: 'drivers', color: 'entity-green' },
  { name: 'reviews', color: 'entity-rose' },
  { name: 'payments', color: 'entity-blue' },
  { name: 'vehicles', color: 'entity-amber' },
  { name: 'booking_status_audit', color: 'entity-slate' },
];

const tableNames = {
  customers: 'Customers',
  drivers: 'Drivers',
  vehicles: 'Vehicles',
  vehicle_types: 'Vehicle types',
  bookings: 'Bookings',
  payments: 'Payments',
  locations: 'Locations',
  reviews: 'Reviews',
  driver_assignments: 'Driver assignments',
  booking_status_audit: 'Status audit',
};

const money = (amount) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(amount || 0));

export default function DatabaseLabPage() {
  const [activeTab, setActiveTab] = useState('schema');
  const [schema, setSchema] = useState(null);
  const [queries, setQueries] = useState([]);
  const [procedures, setProcedures] = useState([]);
  const [normalization, setNormalization] = useState([]);
  const [constraints, setConstraints] = useState(null);
  const [selectedTable, setSelectedTable] = useState('customers');
  const [tablePage, setTablePage] = useState(1);
  const [tableData, setTableData] = useState(null);
  const [tableLoading, setTableLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api('/lab/schema'),
      api('/lab/queries'),
      api('/lab/procedures'),
      api('/lab/normalization'),
      api('/lab/constraints'),
    ]).then(([schemaResult, queryResult, procedureResult, normalizationResult, constraintResult]) => {
      if (!active) return;
      setSchema(schemaResult);
      setQueries(queryResult.queries);
      setProcedures(procedureResult.procedures);
      setNormalization(normalizationResult.forms);
      setConstraints(constraintResult);
    }).catch((requestError) => active && setError(requestError.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (activeTab !== 'table-data' || !selectedTable) return undefined;
    let active = true;
    setTableLoading(true);
    setError('');
    api(`/lab/tables/${encodeURIComponent(selectedTable)}?page=${tablePage}`)
      .then((result) => active && setTableData(result))
      .catch((requestError) => active && setError(requestError.message))
      .finally(() => active && setTableLoading(false));
    return () => { active = false; };
  }, [activeTab, selectedTable, tablePage]);

  async function runAction(path, body = {}, method = 'POST') {
    setError('');
    setNotice(null);
    try {
      const result = await api(path, { method, body });
      setNotice(result);
      if (['transactions', 'constraints'].includes(activeTab)) {
        const refreshed = await api('/lab/schema');
        setSchema(refreshed);
      }
      return result;
    } catch (requestError) {
      setError(requestError.message);
      return null;
    }
  }

  return (
    <>
      <PageHeader eyebrow="THE ENGINE ROOM" title="Database Lab." description="Run real queries, trace relational links and explore SQL and document databases." action={<span className="live-database"><span className="online-dot" /> LIVE MYSQL</span>} />
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {loading ? <div className="loading-panel"><span className="spinner" />Connecting to the RideFlow database…</div> : (
        <div className="lab-shell">
          <nav className="lab-tabs" aria-label="Database concepts">
            {tabs.map(({ id, label, icon: Icon }) => <button key={id} className={`lab-tab ${activeTab === id ? 'selected' : ''}`} onClick={() => { setActiveTab(id); setNotice(null); setError(''); }}>
              <Icon size={16} /><span>{label}</span>
            </button>)}
          </nav>
          <section className="lab-workspace">
            {activeTab === 'schema' && <SchemaPanel schema={schema} />}
            {activeTab === 'table-data' && <TableDataPanel
              tables={Object.keys(groupColumns(schema?.columns || []))}
              selectedTable={selectedTable}
              onSelectTable={(name) => { setSelectedTable(name); setTablePage(1); }}
              page={tablePage}
              onPageChange={setTablePage}
              data={tableData}
              loading={tableLoading}
            />}
            {activeTab === 'diagram' && <DiagramPanel schema={schema} />}
            {activeTab === 'queries' && <QueryPanel queries={queries} runAction={runAction} />}
            {activeTab === 'joins' && <QueryPanel queries={queries} runAction={runAction} joinsOnly />}
            {activeTab === 'normalization' && <NormalizationPanel forms={normalization} />}
            {activeTab === 'transactions' && <TransactionPanel runAction={runAction} notice={notice} />}
            {activeTab === 'triggers' && <TriggerPanel schema={schema} />}
            {activeTab === 'procedures' && <ProcedurePanel procedures={procedures} runAction={runAction} notice={notice} />}
            {activeTab === 'constraints' && <ConstraintPanel constraints={constraints} runAction={runAction} notice={notice} />}
            {activeTab === 'indexes' && <IndexPanel schema={schema} runAction={runAction} />}
            {activeTab === 'mongodb' && <MongoPanel />}
          </section>
          <div className="lab-footnote"><Database size={14} /> {activeTab === 'mongodb' ? 'MongoDB documents are stored separately from RideFlow’s relational MySQL records.' : 'Results are fetched from the connected MySQL database. This lab never executes arbitrary SQL.'}</div>
        </div>
      )}
    </>
  );
}

function MongoPanel() {
  const [documents, setDocuments] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function loadDocuments() {
    setError('');
    setLoading(true);
    try {
      const result = await api('/lab/mongodb/documents');
      setDocuments(result.documents);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadDocuments(); }, []);

  function resetForm() {
    setTitle('');
    setDescription('');
    setEditingId(null);
  }

  async function saveDocument(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await api(editingId ? `/lab/mongodb/documents/${editingId}` : '/lab/mongodb/documents', {
        method: editingId ? 'PUT' : 'POST',
        body: { title, description },
      });
      setMessage(editingId ? 'MongoDB document updated.' : 'MongoDB document created.');
      resetForm();
      await loadDocuments();
      return result;
    } catch (requestError) {
      setError(requestError.message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function deleteDocument(id) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api(`/lab/mongodb/documents/${id}`, { method: 'DELETE' });
      setDocuments((current) => current.filter((document) => document.id !== id));
      setMessage('MongoDB document deleted.');
      setDeletingId(null);
      if (editingId === id) resetForm();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="lab-panel">
      <PanelHeading kicker="DOCUMENT DATABASE · MONGODB" title="Create, read, update, and delete." description="Try CRUD on MongoDB ride notes. These flexible documents live in MongoDB, separate from the normalized MySQL booking tables." right={<span className="count-pill">{documents.length} loaded</span>} />
      <div className="mongodb-model-note">
        <strong>Collection model · lab_documents</strong>
        <code>_id: ObjectId · title · description · createdAt · updatedAt</code>
        <span>Documents are validated by the API and sorted by most recently updated.</span>
      </div>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {message && <div className="alert alert-success" role="status">{message}</div>}
      <div className="mongodb-layout">
        <form className="mongodb-editor" onSubmit={saveDocument}>
          <div className="section-heading"><div><h3>{editingId ? 'Update document' : 'Add a ride note'}</h3><p>Saved as a MongoDB document.</p></div></div>
          <label>Title
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} required placeholder="e.g. Airport pickup notes" />
          </label>
          <label>Description
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} required rows={5} placeholder="Add flexible note data for this demo." />
          </label>
          <div className="mongodb-form-actions">
            <button className="button button-dark" disabled={busy || loading}>{editingId ? <Save size={14} /> : <Plus size={14} />}{editingId ? 'Save changes' : 'Create document'}</button>
            {editingId && <button className="button button-outline" type="button" disabled={busy} onClick={resetForm}><X size={14} />Cancel</button>}
          </div>
          <p className="mongodb-limit-note">Title: up to 100 characters · Description: up to 1,000 characters</p>
        </form>
        <section className="mongodb-records">
          <div className="section-heading"><div><h3>MongoDB documents</h3><p>Showing the latest 100 notes.</p></div><button className="button button-outline" type="button" disabled={loading || busy} onClick={loadDocuments}>Refresh</button></div>
          {loading
            ? <div className="loading-panel"><span className="spinner" />Loading MongoDB documents…</div>
            : documents.length
              ? <div className="mongodb-document-list">{documents.map((document) => <article className="mongodb-document" key={document.id}>
                <div className="mongodb-document-head"><div><h4>{document.title}</h4><small>{new Date(document.updatedAt).toLocaleString()}</small></div>
                  <div className="mongodb-document-actions">
                    <button className="button button-outline" type="button" disabled={busy} aria-label={`Edit ${document.title}`} onClick={() => { setTitle(document.title); setDescription(document.description); setEditingId(document.id); setMessage(''); }}><Pencil size={13} />Edit</button>
                    <button className="button button-outline" type="button" disabled={busy} aria-label={`Delete ${document.title}`} onClick={() => setDeletingId(document.id)}><Trash2 size={13} />Delete</button>
                  </div>
                </div>
                <p>{document.description}</p>
                {deletingId === document.id && <div className="mongodb-delete-confirm" role="group" aria-label="Confirm deletion">
                  <span>Delete this document?</span>
                  <button type="button" className="button button-dark" disabled={busy} onClick={() => deleteDocument(document.id)}>Confirm</button>
                  <button type="button" className="button button-outline" disabled={busy} onClick={() => setDeletingId(null)}>Cancel</button>
                </div>}
                <code>{document.id}</code>
              </article>)}</div>
              : <div className="result-empty">No MongoDB documents yet. Create one to try the CRUD flow.</div>}
        </section>
      </div>
    </div>
  );
}

function TableDataPanel({ tables, selectedTable, onSelectTable, page, onPageChange, data, loading }) {
  return (
    <div className="lab-panel">
      <PanelHeading kicker="LIVE DATABASE ROWS" title="Browse table contents" description="Inspect rows from the connected RideFlow database. This view is read-only and omits password hashes." right={<span className="count-pill">{tables.length} tables</span>} />
      <div className="table-browser-controls">
        <label htmlFor="table-browser-select">TABLE
          <select id="table-browser-select" value={selectedTable} onChange={(event) => onSelectTable(event.target.value)}>
            {tables.map((table) => <option key={table} value={table}>{table}</option>)}
          </select>
        </label>
        <span className="table-browser-count">{data ? `${data.total} total rows` : 'Loading row count…'}</span>
      </div>
      {loading
        ? <div className="loading-panel"><span className="spinner" />Loading table rows…</div>
        : data && <ResultGrid result={{ rows: data.rows }} />}
      <div className="table-browser-pagination">
        <span>Page {page}{data ? ` of ${Math.max(1, Math.ceil(data.total / data.pageSize))}` : ''} · up to 50 rows per page</span>
        <div>
          <button className="button button-outline" disabled={loading || page <= 1} onClick={() => onPageChange(page - 1)}>Previous</button>
          <button className="button button-outline" disabled={loading || !data || page * data.pageSize >= data.total} onClick={() => onPageChange(page + 1)}>Next</button>
        </div>
      </div>
      <p className="table-browser-note">Admin-only, read-only view. Password hashes are never displayed.</p>
    </div>
  );
}

function SchemaPanel({ schema }) {
  const grouped = useMemo(() => groupColumns(schema?.columns || []), [schema]);
  return (
    <div className="lab-panel">
      <PanelHeading kicker="RELATIONAL MODEL" title="Tables & relationships" description="A normalized schema keeps the facts where they belong, with foreign keys connecting the ride." right={<span className="count-pill">{Object.keys(grouped).length} tables</span>} />
      <div className="schema-card-grid">
        {Object.entries(grouped).map(([name, columns]) => <SchemaCard key={name} name={name} columns={columns} relationships={schema?.relationships || []} />)}
      </div>
      <div className="relationship-panel">
        <div className="section-heading"><div><h3>Foreign-key relationships</h3><p>Enforced by InnoDB, not by the interface.</p></div><span className="mini-icon"><GitBranch size={16} /></span></div>
        <div className="relationship-list">{schema?.relationships.map((relation) => <div className="relationship-row" key={`${relation.tableName}-${relation.columnName}`}>
          <span className="relation-table">{relation.tableName}</span><code>{relation.columnName}</code><ArrowRight size={14} /><span className="relation-table">{relation.referencedTable}</span><code>{relation.referencedColumn}</code>
        </div>)}</div>
      </div>
    </div>
  );
}

function DiagramPanel({ schema }) {
  const grouped = groupColumns(schema?.columns || []);
  const relationships = schema?.relationships || [];
  const foreignKeys = new Set(relationships.map((relation) => `${relation.tableName}.${relation.columnName}`));
  const weakEntities = new Set(entities.filter((entity) => {
    const primaryKeys = (grouped[entity.name] || []).filter((column) => column.columnKey === 'PRI');
    return primaryKeys.some((column) => foreignKeys.has(`${entity.name}.${column.columnName}`));
  }).map((entity) => entity.name));
  const indexes = schema?.indexes || [];
  const relationshipDetails = relationships.map((relation) => ({
    ...relation,
    isOneToOne: indexes.some((index) => (
      index.tableName === relation.tableName
      && index.columnName === relation.columnName
      && !index.nonUnique
      && indexes.filter((candidate) => (
        candidate.tableName === index.tableName && candidate.indexName === index.indexName
      )).length === 1
    )),
    label: relation.columnName.replace(/_id$/, '').replace(/_/g, ' '),
  }));
  const weakCount = weakEntities.size;
  return (
    <div className="lab-panel">
      <PanelHeading kicker="ENTITY RELATIONSHIP DIAGRAM" title="How a ride is connected" description="Chen notation: rectangles are entities, ovals are attributes and diamonds are foreign-key relationships. Every column is shown." right={<span className="count-pill">{entities.length} entities · {relationships.length} relationships</span>} />
      <div className="er-notation-legend" aria-label="ER diagram notation">
        <span><i className="notation-entity" /> Strong entity</span>
        <span><i className="notation-weak-entity" /> Weak entity</span>
        <span><i className="notation-attribute" /> Attribute</span>
        <span><i className="notation-primary-key">PK</i> Underlined key attribute</span>
        <span><i className="notation-diamond" /> Relationship</span>
      </div>
      <p className="er-notation-note">
        Weak entities are detected when their primary key depends on a foreign key.
        {weakCount ? ` ${weakCount} weak ${weakCount === 1 ? 'entity is' : 'entities are'} marked with a double rectangle.` : ' All current entities have independent primary keys, so none are weak.'}
      </p>
      <div className="er-entity-grid">
        {entities.map((entity) => {
          const columns = grouped[entity.name] || [];
          const rows = Math.ceil(columns.length / 3);
          const linkHeight = 66 + rows * 52;
          const isWeak = weakEntities.has(entity.name);
          return <article className={`er-entity-card ${entity.color}`} key={entity.name}>
            <div className="er-entity-visual">
              <svg className="er-attribute-links" viewBox={`0 0 420 ${linkHeight}`} preserveAspectRatio="none" aria-hidden="true">
                {columns.map((column, index) => {
                  const x = 70 + (index % 3) * 140;
                  const y = 74 + Math.floor(index / 3) * 52;
                  return <path key={column.columnName} d={`M 210 44 L ${x} ${y}`} />;
                })}
              </svg>
              <div className={`er-entity-box ${isWeak ? 'is-weak' : ''}`} aria-label={`${isWeak ? 'Weak' : 'Strong'} entity ${entity.name}`}>
                <strong>{entity.name}</strong>
                <small>{isWeak ? 'WEAK ENTITY' : 'STRONG ENTITY'}</small>
              </div>
              <div className="er-attribute-list">
                {columns.map((column) => {
                  const isPrimary = column.columnKey === 'PRI';
                  const isForeign = foreignKeys.has(`${entity.name}.${column.columnName}`);
                  return <span className={`er-attribute ${isPrimary ? 'is-primary' : ''} ${isWeak && isPrimary && !isForeign ? 'is-partial-key' : ''}`} key={column.columnName} title={column.columnName}>
                    <span>{column.columnName}</span>
                    <small>{[isPrimary && 'PK', isForeign && 'FK', column.columnKey === 'UNI' && 'UQ'].filter(Boolean).join(' · ')}</small>
                  </span>;
                })}
              </div>
            </div>
          </article>;
        })}
      </div>
      <div className="diagram-relations">
        <div className="section-heading"><div><h3>Foreign-key relationships</h3><p>Each diamond connects the referenced key attribute to the matching foreign-key attribute.</p></div></div>
        <div className="er-relationship-list">{relationshipDetails.map((relation) => <div className="er-relationship-row" key={`${relation.tableName}-${relation.columnName}`}>
          <span className="er-relationship-endpoint"><strong>{relation.referencedTable}</strong><code>{relation.referencedColumn}</code><small>1</small></span>
          <span className="er-relationship-line" aria-hidden="true" />
          <span className="er-relationship-diamond"><span>{relation.label}</span></span>
          <span className="er-relationship-line" aria-hidden="true" />
          <span className="er-relationship-endpoint"><strong>{relation.tableName}</strong><code>{relation.columnName}</code><small>{relation.isOneToOne ? '0..1' : 'N'}</small></span>
        </div>)}</div>
      </div>
    </div>
  );
}

function QueryPanel({ queries, runAction, joinsOnly = false }) {
  const choices = joinsOnly ? queries.filter((query) => query.group === 'Joins') : queries;
  const [selectedId, setSelectedId] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const selected = choices.find((query) => query.id === selectedId) || choices[0];

  useEffect(() => { setSelectedId(choices[0]?.id || ''); setResult(null); }, [joinsOnly, queries]);

  async function execute() {
    if (!selected) return;
    setBusy(true);
    const response = await runAction(`/lab/queries/${selected.id}`);
    setResult(response);
    setBusy(false);
  }

  async function explain() {
    if (!selected || !['left-join', 'revenue-by-driver'].includes(selected.id)) return;
    setBusy(true);
    const response = await runAction(`/lab/explain/${selected.id}`, {}, 'GET');
    setResult(response && { ...response, rows: response.rows, explain: true });
    setBusy(false);
  }

  return (
    <div className="lab-panel">
      <PanelHeading kicker={joinsOnly ? 'JOIN DEMONSTRATION' : 'READ-ONLY SQL CATALOG'} title={joinsOnly ? 'See the join, row by row.' : 'Explore live SQL.'} description={joinsOnly ? 'Compare INNER, LEFT, RIGHT and multi-table joins against actual ride data.' : 'Select a prepared query, run it against MySQL, and inspect the returned rows.'} />
      <div className="query-layout">
        <div className="query-selector">
          <label className="eyebrow" htmlFor={`query-select-${joinsOnly}`}>{joinsOnly ? 'JOIN TYPE' : 'QUERY CATALOG'}</label>
          {choices.map((query) => <button key={query.id} onClick={() => { setSelectedId(query.id); setResult(null); }} className={`query-choice ${selected?.id === query.id ? 'chosen' : ''}`}>
            <span className="query-choice-type">{query.label.split('·')[0].trim()}</span><strong>{query.label.split('·')[1]?.trim()}</strong><small>{query.description}</small>
          </button>)}
          <div className="query-picker-note"><CircleHelp size={15} /> Only curated, read-only SELECT statements are executable from this explorer.</div>
        </div>
        <div className="query-runner">
          {selected && <>
            <div className="query-title-row"><div><span className="eyebrow">{selected.group.toUpperCase()}</span><h3>{selected.label}</h3></div><span className="read-only-badge"><ShieldCheck size={13} /> READ ONLY</span></div>
            <p className="query-description">{selected.description}</p>
            <pre className="sql-code"><code>{selected.sql}</code></pre>
            <div className="query-actions"><button className="button button-dark" onClick={execute} disabled={busy}><Play size={15} />{busy ? 'Running…' : 'Run query'}</button>
              {['left-join', 'revenue-by-driver'].includes(selected.id) && <button className="button button-outline" onClick={explain} disabled={busy}>EXPLAIN plan</button>}
              <span className="query-execution-note"><Database size={13} /> mysql2 · prepared query catalog</span></div>
            {result && <ResultGrid result={result} />}
          </>}
        </div>
      </div>
    </div>
  );
}

function NormalizationPanel({ forms }) {
  return (
    <div className="lab-panel">
      <PanelHeading kicker="DATA DESIGN" title="Normalized by design." description="Each fact is stored once. Foreign keys reconnect the details when a screen needs the full story." />
      <div className="normalization-intro"><span className="normalization-icon"><Layers3 size={20} /></span><p>Normalization reduces update anomalies and keeps a ride's customer, vehicle and payment data consistent. RideFlow's core schema follows 3NF for its operational entities.</p></div>
      <div className="normalization-grid">{forms.map((form, index) => <article className="normalization-card" key={form.form}>
        <div className="normalization-card-head"><span className={`nf-badge nf-${index + 1}`}>{form.form}</span><span className="nf-step">0{index + 1}</span></div>
        <h3>{form.title}</h3><p>{form.example}</p>
        <div className="normalization-tables">{form.tables.map((table) => <code key={table}>{table}</code>)}</div>
      </article>)}</div>
      <div className="normalization-takeaway"><Check size={16} /><span><strong>Why it matters:</strong> change a per-kilometre rate once in <code>vehicle_types</code>, not in every historical booking.</span></div>
    </div>
  );
}

function TransactionPanel({ runAction, notice }) {
  const [busy, setBusy] = useState(false);
  async function run(mode) {
    setBusy(true);
    await runAction('/lab/transactions', { mode });
    setBusy(false);
  }
  return (
    <div className="lab-panel">
      <PanelHeading kicker="ATOMIC OPERATIONS" title="All-or-nothing booking." description="A demo booking writes locations, a ride, driver assignment and payment together in one InnoDB transaction." />
      <div className="transaction-flow">
        {['BEGIN TRANSACTION', 'Lock an available driver + car', 'INSERT locations + booking', 'INSERT assignment + payment', 'COMMIT or ROLLBACK'].map((step, index) => <div className="transaction-step" key={step}><span>{index + 1}</span><strong>{step}</strong>{index < 4 && <ArrowRight size={15} />}</div>)}
      </div>
      <div className="transaction-explainer"><div className="transaction-explain-mark"><RotateCcw size={19} /></div><div><strong>Try both outcomes</strong><p>COMMIT records a completed sample ride (with a real audit entry). ROLLBACK performs the same inserts, then removes all of them. Both actions use the connected database.</p></div></div>
      <div className="transaction-actions"><button className="button button-dark" disabled={busy} onClick={() => run('commit')}><Check size={16} /> Run and COMMIT</button><button className="button button-outline" disabled={busy} onClick={() => run('rollback')}><RotateCcw size={16} /> Run and ROLLBACK</button></div>
      {notice && <NoticeResult notice={notice} />}
    </div>
  );
}

function TriggerPanel({ schema }) {
  return (
    <div className="lab-panel">
      <PanelHeading kicker="DATABASE AUTOMATION" title="Let the database keep its promises." description="MySQL triggers enforce availability, payment and audit rules at the data layer." />
      <div className="trigger-event-card">
        <div className="trigger-event-label"><span className="trigger-pulse" /> NORMAL RIDEFLOW WORKFLOW · TRIGGERS RUN AUTOMATICALLY</div>
        <p>The app changes booking or assignment rows as part of normal ride operations. MySQL fires the matching trigger automatically; users never call a trigger directly.</p>
        <ol className="trigger-workflow">
          <li><strong>Book a ride</strong><span>RideFlow inserts a driver assignment.</span><code>AFTER INSERT → driver and vehicle become ON_TRIP</code></li>
          <li><strong>Complete the ride</strong><span>An admin selects <b>Complete</b> in Ride activity.</span><code>UPDATE bookings → COMPLETED</code></li>
          <li><strong>MySQL handles the follow-up</strong><span>Triggers add the audit record, settle the pending payment, and make the driver and vehicle AVAILABLE.</span></li>
          <li><strong>Accept the next ride</strong><span>The normal availability query can now select that driver and vehicle again.</span></li>
        </ol>
        <div className="trigger-workflow-actions">
          <Link className="button button-dark" to="/rides">Open Ride activity <ArrowRight size={15} /></Link>
          <Link className="button button-outline" to="/book">Open booking flow <LinkIcon size={15} /></Link>
        </div>
        <p className="trigger-persistence-note">Completing a ride is a normal admin action and is saved to MySQL; it is not a rollback demo.</p>
      </div>
      <div className="trigger-list">{schema?.triggers.map((trigger) => <article className="trigger-row" key={trigger.name}>
        <span className="trigger-timing">{trigger.timing}</span>
        <div><strong>{trigger.name}</strong><p><code>{trigger.event}</code> on <code>{trigger.tableName}</code></p><details><summary>View full CREATE TRIGGER code</summary><pre>{`CREATE TRIGGER \`${trigger.name}\` ${trigger.timing} ${trigger.event} ON \`${trigger.tableName}\`\nFOR EACH ROW\n${trigger.statement};`}</pre></details></div>
        <span className="trigger-table-tag">{trigger.tableName}</span>
      </article>)}</div>
    </div>
  );
}

function ProcedurePanel({ procedures, runAction, notice }) {
  const executable = procedures.filter((procedure) => procedure.id !== 'book_taxi');
  const [selectedId, setSelectedId] = useState('get_customer_booking_history');
  const [driverId, setDriverId] = useState('1');
  const [bookingId, setBookingId] = useState('');
  const [busy, setBusy] = useState(false);
  const selected = procedures.find((procedure) => procedure.id === selectedId);

  async function execute() {
    setBusy(true);
    const body = selectedId === 'get_driver_performance' ? { driverId: Number(driverId) } : selectedId === 'cancel_booking' ? { bookingId: Number(bookingId) } : {};
    await runAction(`/lab/procedures/${selectedId}/run`, body);
    setBusy(false);
  }
  return (
    <div className="lab-panel">
      <PanelHeading kicker="REUSABLE DATABASE LOGIC" title="Stored procedures." description="Move important booking rules into callable database routines, then reuse them from the API." />
      <div className="procedure-layout">
        <div className="procedure-list">{procedures.map((procedure) => <button className={`procedure-choice ${selectedId === procedure.id ? 'chosen' : ''}`} key={procedure.id} onClick={() => setSelectedId(procedure.id)}>
          <span className="procedure-icon"><Terminal size={15} /></span><span><strong>{procedure.label}</strong><small>{procedure.description}</small></span>
        </button>)}</div>
        <div className="procedure-detail">
          <span className="eyebrow">MYSQL ROUTINE</span><h3>{selected?.label}</h3><p>{selected?.description}</p>
          <span className="eyebrow procedure-code-label">CALL EXAMPLE</span>
          <pre className="sql-code procedure-code"><code>{selectedId === 'get_customer_booking_history' ? 'CALL get_customer_booking_history(customer_id);' : selectedId === 'get_driver_performance' ? 'CALL get_driver_performance(driver_id);' : selectedId === 'cancel_booking' ? 'CALL cancel_booking(booking_id, customer_id);' : 'CALL book_taxi(customer, category, route, ...);'}</code></pre>
          <details className="procedure-source">
            <summary>View procedure code</summary>
            <pre className="sql-code procedure-definition"><code>{selected?.definition || 'Procedure definition unavailable.'}</code></pre>
          </details>
          {selectedId === 'get_driver_performance' && <label className="compact-input">Driver ID<input type="number" min="1" value={driverId} onChange={(event) => setDriverId(event.target.value)} /></label>}
          {selectedId === 'cancel_booking' && <label className="compact-input">Booking ID<input type="number" min="1" value={bookingId} onChange={(event) => setBookingId(event.target.value)} /></label>}
          {selectedId === 'book_taxi'
            ? <Link className="button button-dark" to="/book">Open the booking flow <LinkIcon size={15} /></Link>
            : <button className="button button-dark" onClick={execute} disabled={busy || (selectedId === 'cancel_booking' && !bookingId)}><Play size={15} />{busy ? 'Executing…' : 'Execute procedure'}</button>}
        </div>
      </div>
      {notice && <NoticeResult notice={notice} />}
    </div>
  );
}

function ConstraintPanel({ constraints, runAction, notice }) {
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    await runAction('/lab/constraints-demo');
    setBusy(false);
  }
  return (
    <div className="lab-panel">
      <PanelHeading kicker="DATA INTEGRITY" title="Invalid data stops here." description="The database rejects invalid coordinates, duplicate identifiers and broken references before they become records." />
      <div className="constraint-demo">
        <div className="constraint-demo-copy"><span className="constraint-lock"><ShieldCheck size={20} /></span><div><strong>Check constraint · latitude ≤ 90°</strong><p>Try a valid location, then an invalid latitude of 120°. Both writes are rolled back after the demonstration.</p></div></div>
        <button className="button button-dark" onClick={run} disabled={busy}><Play size={15} />{busy ? 'Testing constraint…' : 'Run constraint test'}</button>
      </div>
      {notice && <NoticeResult notice={notice} />}
      <div className="constraint-columns">
        <div className="constraint-list-card"><div className="section-heading"><div><h3>Constraint inventory</h3><p>Read directly from information_schema.</p></div></div>
          <div className="constraint-list">{constraints?.constraints.map((item) => <div className="constraint-row" key={`${item.tableName}-${item.name}`}><span className={`constraint-type constraint-${item.type.toLowerCase().replace(' ', '-')}`}>{item.type}</span><span><strong>{item.name}</strong><small>{item.tableName}</small></span></div>)}</div>
        </div>
        <div className="constraint-list-card"><div className="section-heading"><div><h3>CHECK rules</h3><p>Value ranges validated by the SQL engine.</p></div></div>
          <div className="check-rule-list">{constraints?.checks.map((check) => <div className="check-rule" key={`${check.tableName}-${check.name}`}><Check size={15} /><div><strong>{check.name}</strong><small>{check.tableName}</small><code>{check.clause}</code></div></div>)}</div>
        </div>
      </div>
    </div>
  );
}

function IndexPanel({ schema, runAction }) {
  const grouped = {};
  (schema?.indexes || []).forEach((index) => {
    const key = `${index.tableName}.${index.indexName}`;
    if (!grouped[key]) grouped[key] = { tableName: index.tableName, indexName: index.indexName, unique: !index.nonUnique, columns: [] };
    grouped[key].columns.push(index.columnName);
  });
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  async function explain(id) {
    setBusy(true);
    setResult(await runAction(`/lab/explain/${id}`, {}, 'GET'));
    setBusy(false);
  }
  return (
    <div className="lab-panel">
      <PanelHeading kicker="QUERY PERFORMANCE" title="An index is a shortcut, not a second copy." description="Indexed keys let MySQL find related rows without scanning every booking. EXPLAIN reveals the chosen access path." />
      <div className="index-insight"><span className="index-insight-icon"><Search size={18} /></span><div><strong>History lookup · customer_id + requested_at</strong><p>The composite index sorts one customer's rides by newest first, matching the booking history query.</p></div><span className="index-equals">B-tree</span></div>
      <div className="explain-actions">      <button className="button button-dark" onClick={() => explain('booking-history-plan')} disabled={busy}><Play size={15} />EXPLAIN customer history</button><button className="button button-outline" onClick={() => explain('revenue-by-driver')} disabled={busy}>EXPLAIN driver revenue</button></div>
      {result && <ResultGrid result={result} />}
      <div className="index-table-card"><div className="section-heading"><div><h3>Live index inventory</h3><p>Grouped from information_schema.STATISTICS.</p></div><span className="count-pill">{Object.keys(grouped).length} indexes</span></div>
        <div className="index-grid">{Object.values(grouped).map((index) => <div className="index-card" key={`${index.tableName}.${index.indexName}`}><div><span className={index.unique ? 'unique-index' : 'ordinary-index'}>{index.unique ? 'UNIQUE' : 'INDEX'}</span><strong>{index.indexName}</strong></div><code>{index.tableName}({index.columns.join(', ')})</code></div>)}</div>
      </div>
    </div>
  );
}

function SchemaCard({ name, columns, relationships }) {
  const foreignKeys = new Set(relationships.filter((relation) => relation.tableName === name).map((relation) => relation.columnName));
  return <article className="schema-table-card"><div className="schema-table-head"><span className="schema-table-icon"><Table2 size={15} /></span><strong>{name}</strong><span className="column-count">{columns.length}</span></div>
    <div className="schema-column-list">{columns.map((column) => <div className="schema-column" key={column.columnName}><span className="schema-key">{column.columnKey === 'PRI' ? 'PK' : foreignKeys.has(column.columnName) ? 'FK' : column.columnKey === 'UNI' ? 'UQ' : ''}</span><code>{column.columnName}</code><small>{column.columnType}</small></div>)}</div>
  </article>;
}

function ResultGrid({ result }) {
  const rows = result?.rows || [];
  const columns = rows.length ? Object.keys(rows[0]) : [];
  return <div className="query-result">
    <div className="result-heading"><span className="result-dot" /><strong>{result.explain ? 'Execution plan' : 'Query result'}</strong><span>{rows.length} {rows.length === 1 ? 'row' : 'rows'} · live result</span></div>
    {rows.length ? <div className="table-scroll result-table-scroll"><table className="data-table result-table"><thead><tr>{columns.map((column) => <th key={column}>{column.replaceAll('_', ' ')}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{columns.map((column) => <td key={column}>{row[column] === null ? <span className="null-value">NULL</span> : typeof row[column] === 'object' ? JSON.stringify(row[column]) : String(row[column])}</td>)}</tr>)}</tbody></table></div>
      : <div className="result-empty">The query returned no matching rows.</div>}
  </div>;
}

function NoticeResult({ notice }) {
  const details = notice.effects || notice;
  return <div className="lab-notice"><span className="lab-notice-icon"><Check size={16} /></span><div><strong>{notice.result || 'Query completed.'}</strong><span>{notice.triggerEvent || (notice.bookingId ? `Sample booking RF-${String(notice.bookingId).padStart(5, '0')}` : 'Result read from the database.')}</span>
    {notice.effects && <div className="trigger-effect-grid">{Object.entries(details).map(([key, value]) => <span key={key}><small>{key.replaceAll(/([A-Z])/g, ' $1')}</small><strong>{String(value)}</strong></span>)}</div>}
    {notice.validInsertAccepted !== undefined && <div className="constraint-outcome"><span><Check size={14} /> Valid insert accepted: <strong>{String(notice.validInsertAccepted)}</strong></span><span>{notice.invalidRowRejected ? <Check size={14} /> : <CircleHelp size={14} />} Invalid value rejected: <strong>{String(notice.invalidRowRejected)}</strong></span>{notice.databaseMessage && <code>{notice.databaseMessage}</code>}</div>}
    {notice.rows && <ResultGrid result={notice} />}
  </div></div>;
}

function PanelHeading({ kicker, title, description, right }) {
  return <div className="lab-panel-heading"><div><span className="eyebrow">{kicker}</span><h2>{title}</h2><p>{description}</p></div>{right}</div>;
}

function groupColumns(columns) {
  return columns.reduce((grouped, column) => {
    if (!grouped[column.tableName]) grouped[column.tableName] = [];
    grouped[column.tableName].push(column);
    return grouped;
  }, {});
}
