import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../api';
import PageHero from '../components/PageHero';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { getDirectDownloadLink, handleDownload } from '../utils/driveUtils';
import './Resources.css';

const CATEGORIES = ['All', 'Class 10', 'Class 12', 'NCERT', 'JEE', 'NEET', 'UPSC', 'SSC', 'Railway', 'Navodaya', 'Netarhat', 'Sainik School', 'Army'];

const CATEGORY_ICONS = {
  'Class 10': '📖', 'Class 12': '📝', 'NCERT': '📚', 'JEE': '🚀', 'NEET': '🩺',
  'UPSC': '🏛️', 'SSC': '💼', 'Railway': '🚂', 'Navodaya': '🏫',
  'Netarhat': '🏔️', 'Sainik School': '🛡️', 'Army': '⚔️', 'All': '📦'
};

export default function Resources() {
  const { t } = useTranslation();
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [classLevel, setClassLevel] = useState('All');

  const fetchResources = () => {
    setLoading(true);
    const params = {};
    if (activeCategory !== 'All') params.category = activeCategory;
    if (classLevel !== 'All') params.class_level = classLevel;
    if (searchTerm) params.q = searchTerm;

    API.get('/resources', { params })
      .then(res => setResources(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  // Debounced fetch on filter changes
  useEffect(() => {
    const timer = setTimeout(() => fetchResources(), 500);
    return () => clearTimeout(timer);
  }, [activeCategory, classLevel, searchTerm]);

  // Split resources into NCERT and non-NCERT
  const ncertResources = resources.filter(r => r.category === 'NCERT');
  const otherResources = resources.filter(r => r.category !== 'NCERT');

  const renderNcertTable = (ncertList) => {
    const classes = [...new Set(ncertList.map(r => r.class_level))].filter(Boolean).sort((a, b) => b - a);
    if (classes.length === 0) return null;

    return classes.map(cls => {
      const classResources = ncertList.filter(r => r.class_level === cls);
      const subjects = [...new Set(classResources.map(r => r.description))];

      return (
        <div key={cls} className="ncert-class-section fade-in-up">
          <h2 className="ncert-class-title">{t('resources.ncert.class_title', { class: cls })}</h2>
          <div className="ncert-table-wrapper">
            <table className="ncert-table">
              <thead>
                <tr>
                  <th>{t('resources.ncert.subject')}</th>
                  <th>{t('resources.ncert.english_medium')}</th>
                  <th>{t('resources.ncert.hindi_medium')}</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map(sub => {
                  const eng = classResources.find(r => r.description === sub && r.medium === 'english');
                  const hi  = classResources.find(r => r.description === sub && r.medium === 'hindi');
                  const cleanSubject = sub ? sub.replace(/Class \d+ - /, '') : 'Resource';

                  return (
                    <tr key={sub}>
                      <td className="subject-name">{cleanSubject}</td>
                      <td>
                        {eng ? (
                          <a
                            href={getDirectDownloadLink(eng.drive_link)}
                            onClick={(e) => handleDownload(e, getDirectDownloadLink(eng.drive_link), `${sub}_English`)}
                            className="ncert-down-btn eng"
                          >
                            <span className="down-icon">⬇️</span> English
                          </a>
                        ) : <span className="not-available">-</span>}
                      </td>
                      <td>
                        {hi ? (
                          <a
                            href={getDirectDownloadLink(hi.drive_link)}
                            onClick={(e) => handleDownload(e, getDirectDownloadLink(hi.drive_link), `${sub}_Hindi`)}
                            className="ncert-down-btn hi"
                          >
                            <span className="down-icon">⬇️</span> हिन्दी
                          </a>
                        ) : <span className="not-available">-</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      );
    });
  };

  const hasResults = resources.length > 0;
  const hasNcert   = ncertResources.length > 0;
  const hasOther   = otherResources.length > 0;

  return (
    <div className="resources-page">
      <PageHero title={t('resources.hero.title')} subtitle={t('resources.hero.subtitle')} />

      <div className="container resources-container">
        {/* Search & Filters */}
        <div className="resources-filter-box card">
          <div className="search-input-wrapper">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              placeholder={t('resources.filters.search_placeholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="resource-search-input"
            />
          </div>

          <div className="filters-row">
            <div className="filter-group">
              <label>{t('resources.filters.select_category')}</label>
              <select
                value={activeCategory}
                onChange={(e) => setActiveCategory(e.target.value)}
                className="resource-select"
              >
                <option value="All">{t('resources.filters.all_categories')}</option>
                {CATEGORIES.filter(c => c !== 'All').map(cat => (
                  <option key={cat} value={cat}>{t(`guiders.categories.${cat}`)}</option>
                ))}
              </select>
            </div>

            <div className="filter-group">
              <label>{t('resources.filters.select_class')}</label>
              <select
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value)}
                className="resource-select"
              >
                <option value="All">{t('resources.filters.all_classes')}</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(num => (
                  <option key={num} value={num}>Class {num}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : !hasResults ? (
          <EmptyState icon="📂" title={t('resources.empty.title')} subtitle={t('resources.empty.subtitle')} />
        ) : (
          <>
            {/* NCERT Section */}
            {hasNcert && (
              <div className="ncert-container">
                {activeCategory === 'All' && (
                  <h2 className="section-heading"><span>📚</span> NCERT Textbooks</h2>
                )}
                {renderNcertTable(ncertResources) || (
                  <EmptyState icon="📂" title={t('resources.empty.title')} subtitle={t('resources.empty.subtitle')} />
                )}
              </div>
            )}

            {/* Other Categories */}
            {hasOther && (
              <div style={{ marginTop: hasNcert ? '4rem' : '0' }}>
                {activeCategory === 'All' && (
                  <h2 className="section-heading"><span>📋</span> Other Study Materials</h2>
                )}
                <div className="resources-grid">
                  {otherResources.map((res, i) => (
                    <div
                      key={res.id}
                      className="resource-card card fade-in-up"
                      style={{ animationDelay: `${i * 0.05}s` }}
                    >
                      <div className="resource-icon">{CATEGORY_ICONS[res.category] || '📄'}</div>
                      <div className="resource-body">
                        <span className="badge badge-blue resource-cat-badge">{res.category}</span>
                        <h3 className="resource-title">{res.title}</h3>
                        {res.description && <p className="resource-desc">{res.description}</p>}
                        {res.class_level && <span className="resource-class-tag">Class {res.class_level}</span>}
                      </div>
                      <div className="resource-footer">
                        <a
                          href={getDirectDownloadLink(res.drive_link)}
                          onClick={(e) => handleDownload(e, getDirectDownloadLink(res.drive_link), res.title)}
                          className="btn btn-primary btn-sm"
                        >
                          {t('resources.card.download')}
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
