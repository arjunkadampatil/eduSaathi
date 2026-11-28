import { useTranslation } from 'react-i18next';
import { Field } from './ui';

export const EMPTY_MENTOR = {
  field: '',
  designation: '',
  city: '',
  category: '',
  subject: '',
  experience: '',
  tenth_marks: '',
  tenth_board: '',
  twelfth_marks: '',
  twelfth_board: '',
  achievements: '',
  linkedin: '',
  whatsapp: '',
  mentor_type: 'mentor_only',
};
export const MENTOR_KEYS = Object.keys(EMPTY_MENTOR);

const CATEGORIES = ['Engineering', 'Medical', 'Government Jobs', 'Railways', 'Defence', 'Law', 'Navodaya', 'Netarhat', 'Scholarships', 'Teaching'];

// The profile fields guiders and tutors fill in; used at sign-up, on the profile page and by admins.
export default function MentorFields({ value, onChange, role = 'guider', errors = {} }) {
  const { t } = useTranslation();
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  const teaches = role === 'tutor' || value.mentor_type === 'tutor_mentor';

  const input = (key, props = {}) => (
    <Field label={t(`fields.${key}`)} error={errors[key]} hint={props.hint} className={props.className}>
      {({ id, invalid }) => (
        <input id={id} className="input" aria-invalid={invalid} value={value[key] ?? ''} onChange={set(key)} {...props.input} />
      )}
    </Field>
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {input('field', { input: { required: true, maxLength: 100 } })}
      {input('designation', { input: { maxLength: 120 } })}
      {input('city', { input: { maxLength: 80, autoComplete: 'address-level2' } })}
      {input('category', { hint: t('fields.categoryHint'), input: { list: 'mentor-categories', maxLength: 60 } })}
      <datalist id="mentor-categories">
        {CATEGORIES.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      {input('tenth_marks', { input: { maxLength: 20, placeholder: '92%' } })}
      {input('tenth_board', { input: { maxLength: 60, placeholder: 'CBSE' } })}
      {input('twelfth_marks', { input: { maxLength: 20, placeholder: '88%' } })}
      {input('twelfth_board', { input: { maxLength: 60, placeholder: 'BSEB' } })}
      {input('linkedin', { input: { type: 'url', maxLength: 500, placeholder: 'https://www.linkedin.com/in/…' } })}
      {input('whatsapp', { input: { type: 'tel', maxLength: 20, placeholder: '+91 98765 43210', autoComplete: 'tel' } })}
      <Field label={t('fields.achievements')} error={errors.achievements} className="sm:col-span-2">
        {({ id, invalid }) => (
          <textarea id={id} rows={3} maxLength={1000} className="input" aria-invalid={invalid} value={value.achievements ?? ''} onChange={set('achievements')} />
        )}
      </Field>
      {role === 'guider' && (
        <fieldset className="sm:col-span-2">
          <legend className="label">{t('fields.mentor_type')}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {['mentor_only', 'tutor_mentor'].map((type) => (
              <label
                key={type}
                className="flex cursor-pointer items-center gap-2 rounded-card border border-slate-200 px-3 py-2.5 text-sm has-[:checked]:border-primary-500 has-[:checked]:bg-primary-50 dark:border-slate-700 dark:has-[:checked]:bg-primary-500/10"
              >
                <input type="radio" name="mentor_type" className="accent-primary-600" checked={value.mentor_type === type} onChange={() => onChange({ ...value, mentor_type: type })} />
                {t(`mentor.types.${type}`)}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {teaches && (
        <>
          {input('subject', { input: { maxLength: 100 } })}
          {input('experience', { input: { maxLength: 60, placeholder: '3 years' } })}
        </>
      )}
    </div>
  );
}
