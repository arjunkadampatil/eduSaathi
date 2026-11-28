import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Award, BookOpen, MapPin } from 'lucide-react';
import { Avatar } from './ui';

export default function MentorCard({ person, kind = 'guiders', headingLevel = 3 }) {
  const { t } = useTranslation();
  const Heading = `h${headingLevel}`;
  const firstAchievement = person.achievements?.split(',')[0]?.trim();
  const showSubject = kind === 'tutors' && person.subject;

  return (
    <article className="card group relative flex min-w-0 flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
      <div className="flex items-start gap-3.5">
        <Avatar name={person.name} photo={person.photo} size="h-14 w-14 text-lg" />
        <div className="min-w-0 flex-1">
          <Heading className="truncate text-base font-semibold">
            <Link to={`/${kind}/${person.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
              {person.name}
            </Link>
          </Heading>
          {person.designation && <p className="truncate text-sm text-slate-600 dark:text-slate-400">{person.designation}</p>}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {person.category && <span className="badge badge-indigo">{person.category}</span>}
            {kind === 'guiders' && person.mentor_type === 'tutor_mentor' && <span className="badge badge-cyan">{t('directory.alsoTutors')}</span>}
          </div>
        </div>
      </div>
      <dl className="mt-4 space-y-1.5 text-sm text-slate-600 dark:text-slate-400">
        {showSubject && (
          <div className="flex items-center gap-2">
            <dt className="sr-only">{t('mentor.subjects')}</dt>
            <dd className="flex min-w-0 items-center gap-2">
              <BookOpen className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate">
                {person.subject}
                {person.experience ? ` · ${person.experience}` : ''}
              </span>
            </dd>
          </div>
        )}
        {!showSubject && person.field && (
          <div>
            <dt className="sr-only">{t('fields.field')}</dt>
            <dd className="truncate">{person.field}</dd>
          </div>
        )}
        {person.city && (
          <div>
            <dt className="sr-only">{t('fields.city')}</dt>
            <dd className="flex min-w-0 items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate">{person.city}</span>
            </dd>
          </div>
        )}
        {firstAchievement && (
          <div>
            <dt className="sr-only">{t('mentor.achievements')}</dt>
            <dd className="flex min-w-0 items-center gap-2">
              <Award className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
              <span className="truncate">{firstAchievement}</span>
            </dd>
          </div>
        )}
      </dl>
    </article>
  );
}
