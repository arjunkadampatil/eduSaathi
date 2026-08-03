import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import API from '../api';
import TutorCard from '../components/TutorCard';
import PageHero from '../components/PageHero';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import './Tutors.css';

export default function Tutors() {
  const { t } = useTranslation();
  const [tutors, setTutors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get('/tutors')
      .then(res => setTutors(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHero title={t('tutors.hero.title')} subtitle={t('tutors.hero.subtitle')} />

      <div className="container tutors-container">
        {loading ? (
          <LoadingSpinner />
        ) : tutors.length > 0 ? (
          <div className="tutors-grid">
            {tutors.map((tutor, i) => (
              <TutorCard key={tutor.id} tutor={tutor} index={i} t={t} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon="👩‍🏫"
            title={t('tutors.empty.title')}
            subtitle={t('tutors.empty.subtitle')}
          />
        )}
      </div>
    </div>
  );
}
