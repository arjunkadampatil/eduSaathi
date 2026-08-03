import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import API from '../api';
import LoadingSpinner from '../components/LoadingSpinner';
import ProfilePageLayout from '../components/ProfilePageLayout';

export default function TutorProfile() {
  const { id } = useParams();
  const [tutor, setTutor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchTutor = async () => {
      try {
        const res = await API.get(`/tutors/${id}`);
        setTutor(res.data);
      } catch {
        setError('Tutor not found');
      } finally {
        setLoading(false);
      }
    };
    fetchTutor();
  }, [id]);

  if (loading) return <LoadingSpinner />;
  if (error) return (
    <div className="container" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
      <h2>😔 {error}</h2>
      <Link to="/tutors" className="btn btn-primary mt-3">Back to Tutors</Link>
    </div>
  );

  // Tutor-specific field pill
  const categoryPill = (
    <div className="category-pill">🎯 {tutor.field || tutor.subject}</div>
  );

  return (
    <ProfilePageLayout
      person={tutor}
      backTo="/tutors"
      backLabel="← Back to Tutors"
      pageTitle="Tutor Profile"
      categoryPill={categoryPill}
      tipTitle="💡 For Students"
      tipBody={`Reach out to ${tutor.name} for coaching on ${tutor.field || tutor.subject}. They have the experience and knowledge to help you excel in your studies.`}
      tipNote="Contact them via WhatsApp or Email for the fastest response."
    />
  );
}
