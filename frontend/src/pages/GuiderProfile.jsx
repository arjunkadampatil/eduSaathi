import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import API from '../api';
import LoadingSpinner from '../components/LoadingSpinner';
import ProfilePageLayout from '../components/ProfilePageLayout';

export default function GuiderProfile() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [guider, setGuider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchGuider = async () => {
      try {
        const res = await API.get(`/guiders/${id}`);
        setGuider(res.data);
      } catch {
        setError(t('guider_profile.not_found'));
      } finally {
        setLoading(false);
      }
    };
    fetchGuider();
  }, [id, t]);

  if (loading) return <LoadingSpinner />;
  if (error) return (
    <div className="container" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
      <h2>😔 {error}</h2>
      <Link to="/guiders" className="btn btn-primary mt-3">{t('guider_profile.back')}</Link>
    </div>
  );

  // Guider-specific pills shown on the left panel
  const categoryPill = (
    <>
      {guider.category && <div className="category-pill">{guider.category}</div>}
      <div className="category-pill" style={{ marginTop: '-10px', background: '#fef3c7', color: '#92400e' }}>
        🎯 {guider.field}
      </div>
    </>
  );

  // Guider-specific extra info row (mentor_type)
  const extraInfo = guider.mentor_type ? (
    <p className="profile-city">
      🧩 {guider.mentor_type === 'tutor_mentor'
        ? t('guider_profile.mentor_type.tutor_mentor')
        : t('guider_profile.mentor_type.mentor_only')}
    </p>
  ) : null;

  return (
    <ProfilePageLayout
      person={guider}
      backTo="/guiders"
      backLabel={t('guider_profile.back')}
      pageTitle={t('guider_profile.title')}
      categoryPill={categoryPill}
      extraInfo={extraInfo}
      tipTitle={t('guider_profile.tips.title')}
      tipBody={`${t('guider_profile.tips.desc', { name: guider.name, field: guider.field })} ${t('guider_profile.tips.desc_sub')}`}
      tipNote={t('guider_profile.tips.note')}
    />
  );
}
