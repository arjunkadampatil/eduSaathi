import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Download, ExternalLink, FileSpreadsheet, Trash2, Upload } from 'lucide-react';
import { api, ApiError, qs } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Alert, ErrorState, Field, Spinner } from '../../components/ui';
import { useAdminAction } from './useAdminAction';

const COLUMNS = ['title', 'category', 'url', 'description', 'subject', 'class_level', 'medium'];
const EMPTY = { title: '', category: '', url: '', subject: '', class_level: '', medium: '' };

// SheetJS is large, so it only loads when an admin actually imports or downloads a sheet.
const loadXlsx = () => import('xlsx');

async function downloadTemplate() {
  const XLSX = await loadXlsx();
  const sheet = XLSX.utils.json_to_sheet(
    [
      { title: 'Physics Part I', category: 'NCERT', url: 'https://ncert.nic.in/textbook/pdf/leph1dd.zip', description: 'Class 12 Physics', subject: 'Physics', class_level: 12, medium: 'english' },
      { title: 'NTA Abhyas', category: 'JEE', url: 'https://nta.ac.in/abhyas', description: 'Free mock tests', subject: '', class_level: '', medium: '' },
    ],
    { header: COLUMNS },
  );
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Resources');
  XLSX.writeFile(book, 'edusaathi-resources-template.xlsx');
}

function BulkImport() {
  const { t } = useTranslation();
  const toast = useToast();
  const inputRef = useRef(null);
  const action = useAdminAction([['resources'], ['resource-categories'], ['admin']]);
  const [rowErrors, setRowErrors] = useState([]);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRowErrors([]);
    try {
      const XLSX = await loadXlsx();
      const book = XLSX.read(await file.arrayBuffer());
      const rows = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { defval: '' });
      const resources = rows.map((r) => Object.fromEntries(COLUMNS.map((c) => [c, String(r[c] ?? '').trim()])));
      action.mutate(
        { method: 'post', path: '/api/resources/bulk', body: { resources } },
        {
          onSuccess: (res) => toast.success(t('admin.imported', { count: res.created })),
          onError: (err) => {
            if (!(err instanceof ApiError)) return;
            // "resources.3.url" -> spreadsheet row 5 (header row + zero-based index).
            setRowErrors(
              err.details.map((d) => {
                const [, index, field] = d.path.split('.');
                return t('admin.rowError', { row: Number(index) + 2, message: `${field}: ${d.message}` });
              }),
            );
          },
        },
      );
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <section className="card space-y-4 p-5" aria-labelledby="bulk-title">
      <h2 id="bulk-title" className="card-title flex items-center gap-2">
        <FileSpreadsheet className="h-5 w-5 text-emerald-600" aria-hidden="true" /> {t('admin.bulk')}
      </h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">{t('admin.bulkText')}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-secondary btn-sm" onClick={downloadTemplate}>
          <Download className="h-4 w-4" aria-hidden="true" /> {t('admin.template')}
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => inputRef.current?.click()} disabled={action.isPending}>
          {action.isPending ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" aria-hidden="true" />} {t('admin.upload')}
        </button>
        <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" className="sr-only" tabIndex={-1} aria-label={t('admin.upload')} onChange={onFile} />
      </div>
      {rowErrors.length > 0 && (
        <Alert>
          <ul className="list-inside list-disc space-y-0.5">
            {rowErrors.slice(0, 10).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Alert>
      )}
    </section>
  );
}

export default function AdminResources() {
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [category, setCategory] = useState('');
  const categories = useQuery({ queryKey: ['resource-categories'], queryFn: () => api.get('/api/resources/categories') });
  const list = useQuery({ queryKey: ['resources', { category }], queryFn: () => api.get(`/api/resources${qs({ category })}`) });
  const action = useAdminAction([['resources'], ['resource-categories'], ['admin']]);

  const add = (e) => {
    e.preventDefault();
    setErrors({});
    action.mutate(
      { method: 'post', path: '/api/resources', body: form, success: t('admin.added') },
      { onSuccess: () => setForm(EMPTY), onError: (err) => err instanceof ApiError && setErrors(err.fieldErrors) },
    );
  };
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
      <div className="space-y-6">
        <form className="card space-y-4 p-5" onSubmit={add}>
          <h2 className="card-title">{t('admin.addResource')}</h2>
          <Field label={t('admin.resTitle')} error={errors.title}>
            {({ id, invalid }) => <input id={id} required minLength={2} className="input" aria-invalid={invalid} value={form.title} onChange={set('title')} />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('admin.resCategory')} error={errors.category}>
              {({ id, invalid }) => <input id={id} required list="resource-categories" className="input" aria-invalid={invalid} value={form.category} onChange={set('category')} />}
            </Field>
            <Field label={t('admin.resSubject')} error={errors.subject}>
              {({ id }) => <input id={id} className="input" value={form.subject} onChange={set('subject')} />}
            </Field>
          </div>
          <datalist id="resource-categories">{categories.data?.map((c) => <option key={c.name} value={c.name} />)}</datalist>
          <Field label={t('admin.resUrl')} error={errors.url}>
            {({ id, invalid }) => <input id={id} type="url" required className="input" aria-invalid={invalid} placeholder="https://" value={form.url} onChange={set('url')} />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('resources.class')} error={errors.class_level}>
              {({ id }) => (
                <select id={id} className="input" value={form.class_level} onChange={set('class_level')}>
                  <option value="">–</option>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {t('common.class', { n })}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label={t('resources.medium')} error={errors.medium}>
              {({ id }) => (
                <select id={id} className="input" value={form.medium} onChange={set('medium')}>
                  <option value="">–</option>
                  <option value="english">{t('resources.english')}</option>
                  <option value="hindi">{t('resources.hindi')}</option>
                </select>
              )}
            </Field>
          </div>
          <button type="submit" className="btn btn-primary" disabled={action.isPending}>
            {action.isPending && <Spinner className="h-4 w-4" />} {t('admin.add')}
          </button>
        </form>
        <BulkImport />
      </div>

      <section className="card" aria-labelledby="manage-title">
        <div className="card-header">
          <h2 id="manage-title" className="card-title">
            {t('admin.manage')}
          </h2>
          <select className="input w-auto py-1.5 text-sm" aria-label={t('admin.resCategory')} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">{t('common.all')}</option>
            {categories.data?.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name} ({c.count})
              </option>
            ))}
          </select>
        </div>
        {list.isPending && <div className="skeleton m-4 h-64" />}
        {list.isError && <ErrorState error={list.error} onRetry={list.refetch} />}
        <ul className="max-h-[640px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
          {list.data?.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{r.title}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {[r.category, r.subject, r.class_level && t('common.class', { n: r.class_level }), r.medium].filter(Boolean).join(' · ')}
                </p>
              </div>
              <a href={r.url} target="_blank" rel="noreferrer" className="btn btn-ghost p-2" aria-label={`${t('resources.open')}: ${r.title}`}>
                <ExternalLink className="h-4 w-4" />
              </a>
              <button
                type="button"
                className="btn btn-ghost p-2 text-red-600 dark:text-red-400"
                aria-label={`${t('common.delete')}: ${r.title}`}
                onClick={() => window.confirm(t('common.confirmDelete')) && action.mutate({ method: 'delete', path: `/api/resources/${r.id}`, success: t('admin.deleted') })}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
