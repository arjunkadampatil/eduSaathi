const { z } = require('zod');

const text = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v));
const optionalText = (max) => text(max).nullish();

const url = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || /^https?:\/\//i.test(v), 'Must start with http:// or https://')
  .transform((v) => (v === '' ? null : v));

const phone = z
  .string()
  .trim()
  .max(20)
  .refine((v) => v === '' || /^[+\d][\d\s-]{6,18}$/.test(v), 'Enter a valid phone number')
  .transform((v) => (v === '' ? null : v));

const id = z.coerce.number().int().positive();
const idParams = z.object({ id });

const ROLES = ['student', 'guider', 'tutor', 'admin'];

// Fields a guider or tutor shows on their public profile.
const mentorProfile = z.object({
  field: optionalText(100),
  designation: optionalText(120),
  city: optionalText(80),
  category: optionalText(60),
  subject: optionalText(100),
  experience: optionalText(60),
  tenth_marks: optionalText(20),
  tenth_board: optionalText(60),
  twelfth_marks: optionalText(20),
  twelfth_board: optionalText(60),
  achievements: optionalText(1000),
  linkedin: url.nullish(),
  whatsapp: phone.nullish(),
  mentor_type: z.enum(['mentor_only', 'tutor_mentor']).optional(),
});
const MENTOR_FIELDS = Object.keys(mentorProfile.shape);

const accountFields = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(100),
  phone: phone.nullish(),
  bio: optionalText(500),
  school: optionalText(120),
  class_level: z.union([z.coerce.number().int().min(1).max(12), z.literal('').transform(() => null)]).nullish(),
});

const profileUpdate = accountFields.merge(mentorProfile).partial({ name: true });

const createMentor = accountFields.merge(mentorProfile).extend({
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(['guider', 'tutor']),
});

const resource = z.object({
  title: z.string().trim().min(2).max(200),
  category: z.string().trim().min(2).max(40),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((v) => /^https?:\/\//i.test(v), 'Must start with http:// or https://'),
  description: optionalText(500),
  subject: optionalText(80),
  class_level: z.union([z.coerce.number().int().min(1).max(12), z.literal('').transform(() => null)]).nullish(),
  medium: z.union([z.enum(['english', 'hindi']), z.literal('').transform(() => null)]).nullish(),
});

const announcement = z.object({
  title: z.string().trim().min(3).max(200),
  description: optionalText(1000),
  link: url.nullish(),
});

const message = z.object({
  receiver_id: id,
  content: z.string().trim().min(1, 'Message is empty').max(2000),
});

module.exports = {
  text,
  url,
  id,
  idParams,
  ROLES,
  mentorProfile,
  MENTOR_FIELDS,
  profileUpdate,
  createMentor,
  resource,
  announcement,
  message,
};
