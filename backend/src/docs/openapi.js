/**
 * OpenAPI 3.0.3 description of the Smart PetCare API.
 *
 * The document is assembled with small local helpers so the repeated envelope shapes
 * ({ success, data }, { success, count, data }, error responses) stay consistent, but the
 * exported value is a plain object that any Swagger UI / validator can consume directly.
 */

const OBJECT_ID = '665f1c2a9b1e4c0012a3b4c5';
const PET_ID = '665f1c2a9b1e4c0012a3b401';
const VET_ID = '665f1c2a9b1e4c0012a3b402';
const OWNER_ID = '665f1c2a9b1e4c0012a3b403';
const CONSULTATION_ID = '665f1c2a9b1e4c0012a3b404';

const schemaRef = (name) => ({ $ref: `#/components/schemas/${name}` });
const responseRef = (name) => ({ $ref: `#/components/responses/${name}` });

const objectId = (description, example = OBJECT_ID) => ({
  type: 'string',
  description,
  example,
});

const dateTime = (description) => ({ type: 'string', format: 'date-time', description });

const timestamps = () => ({
  createdAt: dateTime('When the document was created.'),
  updatedAt: dateTime('When the document was last modified.'),
});

const jsonContent = (schema, example) => ({
  'application/json': example === undefined ? { schema } : { schema, example },
});

const envelope = (dataSchema, extraProps = {}) => ({
  type: 'object',
  properties: {
    success: { type: 'boolean', example: true },
    ...extraProps,
    data: dataSchema,
  },
});

/** A response carrying a single document: { success, data }. */
const okItem = (description, name) => ({
  description,
  content: jsonContent(envelope(schemaRef(name))),
});

/** 200 carrying an array plus its length: { success, count, data }. */
const okList = (description, name) => ({
  description,
  content: jsonContent(
    envelope(
      { type: 'array', items: schemaRef(name) },
      { count: { type: 'integer', description: 'Number of documents in data.', example: 2 } }
    )
  ),
});

const okObject = (description, properties, extraProps = {}) => ({
  description,
  content: jsonContent(envelope({ type: 'object', properties }, extraProps)),
});

/** Delete handlers answer with the id they removed rather than a 204. */
const okDeleted = (description) =>
  okObject(description, { id: objectId('Id of the document that was removed.') });

const okUpdatedCount = (description) =>
  okObject(description, {
    updated: { type: 'integer', description: 'How many documents were modified.', example: 3 },
  });

const idParam = (description) => ({
  name: 'id',
  in: 'path',
  required: true,
  description,
  schema: { type: 'string', example: OBJECT_ID },
});

const queryParam = (name, description, schema) => ({
  name,
  in: 'query',
  required: false,
  description,
  schema,
});

const petQueryParam = (description) =>
  queryParam('pet', description, { type: 'string', example: PET_ID });

const booleanStringParam = (name, description) =>
  queryParam(name, description, { type: 'string', enum: ['true', 'false'], example: 'true' });

const IMAGE_FILE_PROPERTY = {
  type: 'string',
  format: 'binary',
  description:
    'Image file sent under the field name "image". Allowed types: image/jpeg, image/png, ' +
    'image/webp, image/heic, image/heif. Maximum size 5 MB (MAX_UPLOAD_BYTES), one file per request.',
};

/** Cloudinary is optional at boot, so every upload route can fail for infrastructure reasons. */
const uploadFailureResponses = () => ({
  502: {
    description: 'Cloudinary rejected the upload.',
    content: jsonContent(schemaRef('ErrorResponse')),
  },
  503: {
    description: 'Image uploads are unavailable because Cloudinary is not configured.',
    content: jsonContent(schemaRef('ErrorResponse')),
  },
});

const PET_SPECIES = ['dog', 'cat', 'bird', 'rabbit', 'other'];
const CONSULTATION_STATUSES = ['requested', 'scheduled', 'active', 'completed', 'cancelled'];
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'cancelled', 'refunded'];
const REMINDER_KINDS = [
  'vaccination',
  'medication',
  'appointment',
  'grooming',
  'feeding',
  'other',
];
const TRACKING_KINDS = ['weight', 'activity', 'water', 'food', 'medication', 'mood'];
const GUIDANCE_CATEGORIES = [
  'emergency',
  'first-aid',
  'pet-care',
  'vaccination',
  'nutrition',
  'wellness',
  'medication',
  'behavior',
];
const UPLOAD_SCOPES = ['pets', 'avatars', 'guidance', 'chat', 'misc'];

module.exports = {
  openapi: '3.0.3',

  info: {
    title: 'Smart PetCare API',
    version: '1.0.0',
    description: [
      'REST API for the Smart PetCare platform: pet profiles, reminders, vaccinations, diet',
      'plans, health tracking, symptom checks, vet consultations with chat, payments, alerts,',
      'notifications, guidance articles and administration.',
      '',
      '## Response shape',
      'Every successful response is `{ "success": true, "data": ... }`. List endpoints add a',
      '`count` field: `{ "success": true, "count": 3, "data": [...] }`. Documents serialise with',
      '`id` (never `_id`), carry `createdAt` / `updatedAt`, and a `User` never includes its',
      '`password`.',
      '',
      'Every failure is `{ "success": false, "message": "...", "details"?: [...] }`. `details` is',
      'present for Mongoose validation errors and carries one string per invalid field. In',
      'development an unexpected 500 also includes a `stack` field.',
      '',
      '## Authorisation',
      'Authentication is a JWT bearer token obtained from `POST /auth/register` or',
      '`POST /auth/login`. Three roles exist:',
      '',
      '- **owner** — scoped strictly to their own records. They see only their own pets and',
      '  everything hanging off them (reminders, vaccinations, diet plans, tracking entries,',
      '  symptom checks), their own consultations, payments and alerts. Writing to a pet-owned',
      '  record always requires being that pet\u2019s owner.',
      '- **vet** — may read any pet and its records, and sees the consultations assigned to',
      '  them. A vet account can only log in once an admin has approved it.',
      '- **admin** — sees and administers everything, and is the only role that can approve',
      '  vets, edit system settings, suspend users, publish guidance articles, delete',
      '  consultations and refund payments.',
      '',
      'A suspended account is rejected with 403 on every authenticated request.',
    ].join('\n'),
    contact: { name: 'Smart PetCare' },
  },

  servers: [
    { url: 'http://localhost:5000/api', description: 'Local' },
    { url: 'https://smart-petcare.onrender.com/api', description: 'Render' },
  ],

  security: [{ bearerAuth: [] }],

  tags: [
    { name: 'Health', description: 'Service and dependency status.' },
    { name: 'Auth', description: 'Registration, login, profile and password management.' },
    { name: 'Vets', description: 'Directory of approved veterinarians.' },
    { name: 'Pets', description: 'Pet profiles and photos.' },
    { name: 'Uploads', description: 'Standalone Cloudinary image uploads and deletions.' },
    { name: 'Reminders', description: 'Care reminders with optional repetition.' },
    { name: 'Vaccinations', description: 'Vaccination history and due dates.' },
    { name: 'Diet Plans', description: 'Feeding plans and their items.' },
    { name: 'Tracking', description: 'Weight, activity, water, food, medication and mood logs.' },
    { name: 'Symptom Checks', description: 'Rule-based symptom triage.' },
    { name: 'Consultations', description: 'Vet consultations, their chat and reports.' },
    { name: 'Payments', description: 'Consultation payments, cancellations and refunds.' },
    { name: 'Alerts', description: 'Per-owner pet alerts.' },
    { name: 'Notifications', description: 'Notification events and delivery preferences.' },
    { name: 'Guidance', description: 'Public guidance and first-aid articles.' },
    { name: 'Admin', description: 'Statistics, vet approvals, users and system settings.' },
  ],

  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'JWT returned by `POST /auth/register` and `POST /auth/login`. Send it as ' +
          '`Authorization: Bearer <token>`. Tokens expire after JWT_EXPIRES_IN (30 days by default).',
      },
    },

    schemas: {
      ErrorResponse: {
        type: 'object',
        description: 'Uniform failure body produced by the central error handler.',
        required: ['success', 'message'],
        properties: {
          success: { type: 'boolean', example: false },
          message: {
            type: 'string',
            description: 'Human readable reason for the failure.',
            example: 'Pet not found',
          },
          details: {
            description:
              'Only present when the error carries extra context. Mongoose validation errors ' +
              'produce one string per invalid field.',
            example: ['Pet name is required'],
          },
          stack: {
            type: 'string',
            description:
              'Only present for unexpected 500s while the server runs with NODE_ENV=development.',
          },
        },
      },

      Image: {
        type: 'object',
        description: 'A Cloudinary-hosted image. `publicId` is what lets the API delete it later.',
        required: ['url', 'publicId'],
        properties: {
          url: {
            type: 'string',
            format: 'uri',
            example: 'https://res.cloudinary.com/demo/image/upload/v1/smart-petcare/pets/abc.jpg',
          },
          publicId: { type: 'string', example: 'smart-petcare/pets/abc' },
          width: { type: 'integer', example: 1200 },
          height: { type: 'integer', example: 900 },
          format: { type: 'string', example: 'jpg' },
          bytes: { type: 'integer', example: 184320 },
        },
      },

      User: {
        type: 'object',
        description: 'An account. The password hash is never serialised.',
        properties: {
          id: objectId('Account id.', OWNER_ID),
          role: {
            type: 'string',
            enum: ['owner', 'vet', 'admin'],
            default: 'owner',
            example: 'owner',
          },
          name: { type: 'string', example: 'Ayesha Khan' },
          email: { type: 'string', format: 'email', example: 'ayesha@example.com' },
          phone: { type: 'string', example: '+923001234567' },
          avatar: schemaRef('Image'),
          clinicName: {
            type: 'string',
            description: 'Vet profile field.',
            example: 'Paws & Claws Clinic',
          },
          qualification: { type: 'string', description: 'Vet profile field.', example: 'DVM, MPhil' },
          specialty: { type: 'string', description: 'Vet profile field.', example: 'Dermatology' },
          experienceYears: { type: 'number', description: 'Vet profile field.', example: 8 },
          consultationFeeCents: {
            type: 'number',
            description:
              'Vet profile field. Copied onto a consultation when it is created; defaults to ' +
              '300000 when the vet has not set one.',
            example: 250000,
          },
          accountStatus: {
            type: 'string',
            enum: ['active', 'suspended'],
            default: 'active',
            example: 'active',
          },
          vetApprovalStatus: {
            type: 'string',
            enum: ['pending', 'approved', 'rejected'],
            description: 'Set only on vet accounts; defaults to "pending" at registration.',
            example: 'approved',
          },
          ...timestamps(),
        },
      },

      Pet: {
        type: 'object',
        properties: {
          id: objectId('Pet id.', PET_ID),
          owner: objectId('Id of the owning user.', OWNER_ID),
          name: { type: 'string', example: 'Simba' },
          species: { type: 'string', enum: PET_SPECIES, example: 'dog' },
          breed: { type: 'string', example: 'Labrador Retriever' },
          sex: {
            type: 'string',
            enum: ['male', 'female', 'unknown'],
            default: 'unknown',
            example: 'male',
          },
          birthDate: dateTime('Date of birth.'),
          weightKg: { type: 'number', minimum: 0, example: 24.5 },
          image: schemaRef('Image'),
          color: { type: 'string', example: 'Golden' },
          microchipId: { type: 'string', example: '900012345678901' },
          notes: { type: 'string', example: 'Allergic to chicken.' },
          ...timestamps(),
        },
      },

      PetSummary: {
        type: 'object',
        description: 'Trimmed pet returned where a pet reference is populated.',
        properties: {
          id: objectId('Pet id.', PET_ID),
          name: { type: 'string', example: 'Simba' },
          species: { type: 'string', enum: PET_SPECIES, example: 'dog' },
          image: schemaRef('Image'),
        },
      },

      VetSummary: {
        type: 'object',
        description: 'Trimmed vet returned where a vet reference is populated.',
        properties: {
          id: objectId('Vet id.', VET_ID),
          name: { type: 'string', example: 'Dr. Bilal Ahmed' },
          clinicName: { type: 'string', example: 'Paws & Claws Clinic' },
          specialty: { type: 'string', example: 'Dermatology' },
        },
      },

      Reminder: {
        type: 'object',
        properties: {
          id: objectId('Reminder id.'),
          pet: objectId('Id of the pet the reminder belongs to.', PET_ID),
          kind: { type: 'string', enum: REMINDER_KINDS, default: 'other', example: 'medication' },
          title: { type: 'string', example: 'Evening deworming tablet' },
          dueAt: dateTime('When the reminder falls due.'),
          repeat: {
            type: 'string',
            enum: ['daily', 'weekly', 'monthly', 'yearly'],
            description:
              'When set, completing the reminder automatically creates the next occurrence.',
            example: 'monthly',
          },
          completedAt: dateTime('Set when the reminder is completed; null while outstanding.'),
          notes: { type: 'string', example: 'Give with food.' },
          ...timestamps(),
        },
      },

      Vaccination: {
        type: 'object',
        properties: {
          id: objectId('Vaccination id.'),
          pet: objectId('Id of the vaccinated pet.', PET_ID),
          vaccine: { type: 'string', example: 'Rabies' },
          administeredAt: dateTime('When the dose was given.'),
          nextDueAt: dateTime('When the next dose is due, if any.'),
          veterinarian: { type: 'string', example: 'Dr. Bilal Ahmed' },
          clinic: { type: 'string', example: 'Paws & Claws Clinic' },
          batchNumber: { type: 'string', example: 'RB-2291' },
          status: {
            type: 'string',
            enum: ['completed', 'due', 'overdue'],
            default: 'completed',
            description:
              'Derived by the server on every save, never supplied by the client: "completed" ' +
              'when there is no nextDueAt or it is more than 30 days away, "due" within the next ' +
              '30 days, "overdue" once it has passed.',
            example: 'due',
          },
          ...timestamps(),
        },
      },

      DietItem: {
        type: 'object',
        properties: {
          id: objectId('Item id, generated by the server.'),
          name: { type: 'string', example: 'Dry kibble' },
          amount: { type: 'string', example: '150 g' },
          time: { type: 'string', example: '08:00' },
          notes: { type: 'string', example: 'Soak in warm water.' },
        },
      },

      DietPlan: {
        type: 'object',
        properties: {
          id: objectId('Diet plan id.'),
          pet: objectId('Id of the pet the plan belongs to.', PET_ID),
          title: { type: 'string', example: 'Weight management plan' },
          dailyCalories: { type: 'number', minimum: 0, example: 1100 },
          waterMl: { type: 'number', minimum: 0, example: 900 },
          items: { type: 'array', items: schemaRef('DietItem') },
          active: {
            type: 'boolean',
            default: true,
            description: 'Activating a plan deactivates every other plan for the same pet.',
            example: true,
          },
          ...timestamps(),
        },
      },

      TrackingEntry: {
        type: 'object',
        properties: {
          id: objectId('Tracking entry id.'),
          pet: objectId('Id of the tracked pet.', PET_ID),
          kind: { type: 'string', enum: TRACKING_KINDS, example: 'weight' },
          value: { type: 'number', example: 24.5 },
          unit: { type: 'string', example: 'kg' },
          recordedAt: dateTime('When the measurement was taken; defaults to now.'),
          note: { type: 'string', example: 'Weighed after the morning walk.' },
          ...timestamps(),
        },
      },

      SymptomAnswer: {
        type: 'object',
        required: ['symptom'],
        properties: {
          symptom: { type: 'string', example: 'Vomiting' },
          present: { type: 'boolean', default: false, example: true },
          detail: { type: 'string', example: 'Twice since last night.' },
        },
      },

      SymptomCheck: {
        type: 'object',
        properties: {
          id: objectId('Symptom check id.'),
          pet: {
            description:
              'Pet id, or a populated { id, name, species } object on the list and read endpoints.',
            oneOf: [objectId('Pet id.', PET_ID), schemaRef('PetSummary')],
          },
          answers: { type: 'array', items: schemaRef('SymptomAnswer') },
          summary: {
            type: 'string',
            description: 'Generated by the server from the reported symptoms.',
            example: 'Reported Vomiting, Lethargy. Assessed urgency is medium.',
          },
          urgency: {
            type: 'string',
            enum: ['low', 'medium', 'high', 'emergency'],
            default: 'low',
            description:
              'Derived server-side: "emergency" when a reported symptom mentions bleeding, ' +
              'seizure, collapse, unconscious, breathing, choking, poison or bloat; otherwise ' +
              '"high" for 4 or more present symptoms, "medium" for 2 or 3, "low" below that.',
            example: 'medium',
          },
          guidance: {
            type: 'array',
            description: 'Ids of related guidance articles.',
            items: objectId('Guidance article id.'),
          },
          ...timestamps(),
        },
      },

      Consultation: {
        type: 'object',
        properties: {
          id: objectId('Consultation id.', CONSULTATION_ID),
          owner: objectId('Id of the pet owner who requested it.', OWNER_ID),
          pet: {
            description: 'Pet id, or a populated { id, name, species, image } object on reads.',
            oneOf: [objectId('Pet id.', PET_ID), schemaRef('PetSummary')],
          },
          vet: {
            description:
              'Vet id, or a populated { id, name, clinicName, specialty } object on reads.',
            oneOf: [objectId('Vet id.', VET_ID), schemaRef('VetSummary')],
          },
          status: {
            type: 'string',
            enum: CONSULTATION_STATUSES,
            default: 'requested',
            description:
              'Allowed transitions: requested to scheduled or cancelled, scheduled to active or ' +
              'cancelled, active to completed or cancelled. completed and cancelled are final.',
            example: 'scheduled',
          },
          reason: { type: 'string', example: 'Itchy skin and hair loss on the back.' },
          scheduledAt: dateTime('Agreed appointment time.'),
          startedAt: dateTime('Set automatically when the status becomes "active".'),
          completedAt: dateTime('Set automatically when the status becomes "completed".'),
          feeCents: {
            type: 'number',
            minimum: 0,
            description:
              'Always copied from the vet profile at creation time, never taken from the request.',
            example: 250000,
          },
          report: { type: 'string', example: 'Diagnosed with atopic dermatitis...' },
          ...timestamps(),
        },
      },

      ChatMessage: {
        type: 'object',
        properties: {
          id: objectId('Message id.'),
          consultation: objectId('Consultation the message belongs to.', CONSULTATION_ID),
          sender: objectId('Id of the user who sent it.', OWNER_ID),
          body: { type: 'string', example: 'Here is a photo of the rash.' },
          sentAt: dateTime('When the message was sent; defaults to now.'),
          readAt: dateTime('Set once the other participant marks the thread as read.'),
          attachment: {
            type: 'object',
            description: 'Present when the message was posted with an image.',
            properties: {
              url: { type: 'string', format: 'uri' },
              publicId: { type: 'string' },
              name: { type: 'string', example: 'rash.jpg' },
              mimeType: { type: 'string', example: 'image/jpeg' },
            },
          },
          ...timestamps(),
        },
      },

      Payment: {
        type: 'object',
        properties: {
          id: objectId('Payment id.'),
          user: objectId('Id of the paying user.', OWNER_ID),
          consultation: objectId('Consultation being paid for, if any.', CONSULTATION_ID),
          amountCents: { type: 'number', minimum: 0, example: 250000 },
          currency: {
            type: 'string',
            default: 'PKR',
            description: 'Upper-cased on save.',
            example: 'PKR',
          },
          methodLabel: { type: 'string', example: 'JazzCash' },
          status: {
            type: 'string',
            enum: PAYMENT_STATUSES,
            default: 'pending',
            description: 'A consultation can only ever have one payment in the "paid" state.',
            example: 'pending',
          },
          ...timestamps(),
        },
      },

      PetAlert: {
        type: 'object',
        properties: {
          id: objectId('Alert id.'),
          owner: objectId('Owner the alert is addressed to.', OWNER_ID),
          pet: objectId('Related pet, if any.', PET_ID),
          title: { type: 'string', example: 'Weight climbing' },
          message: { type: 'string', example: 'Simba has gained 2 kg in the last month.' },
          severity: {
            type: 'string',
            enum: ['info', 'warning', 'critical'],
            default: 'info',
            example: 'warning',
          },
          readAt: dateTime('Set once the alert is marked read; null while unread.'),
          ...timestamps(),
        },
      },

      NotificationEvent: {
        type: 'object',
        properties: {
          id: objectId('Notification id.'),
          owner: objectId('User the notification belongs to.', OWNER_ID),
          kind: {
            type: 'string',
            enum: ['health', 'reminder', 'consultation', 'payment'],
            example: 'reminder',
          },
          title: { type: 'string', example: 'Vaccination due' },
          message: { type: 'string', example: "Simba's rabies booster is due next week." },
          readAt: dateTime('Set once the notification is marked read; null while unread.'),
          pet: objectId('Related pet, if any.', PET_ID),
          reminder: objectId('Related reminder, if any.'),
          consultation: objectId('Related consultation, if any.', CONSULTATION_ID),
          payment: objectId('Related payment, if any.'),
          ...timestamps(),
        },
      },

      NotificationPreferences: {
        type: 'object',
        description:
          'One document per user, created on first read with every channel enabled except marketing.',
        properties: {
          id: objectId('Preferences id.'),
          user: objectId('Owning user.', OWNER_ID),
          push: { type: 'boolean', default: true, example: true },
          email: { type: 'boolean', default: true, example: true },
          sms: { type: 'boolean', default: true, example: false },
          reminders: { type: 'boolean', default: true, example: true },
          healthAlerts: { type: 'boolean', default: true, example: true },
          chatMessages: { type: 'boolean', default: true, example: true },
          marketing: { type: 'boolean', default: false, example: false },
          ...timestamps(),
        },
      },

      GuidanceArticle: {
        type: 'object',
        properties: {
          id: objectId('Article id.'),
          category: { type: 'string', enum: GUIDANCE_CATEGORIES, example: 'first-aid' },
          title: { type: 'string', example: 'What to do if your dog is choking' },
          summary: { type: 'string', example: 'Recognise choking and act in the first minute.' },
          body: { type: 'string', example: 'Stay calm, open the mouth and look for...' },
          species: {
            type: 'array',
            description: 'Species the article applies to; empty means all.',
            items: { type: 'string', enum: PET_SPECIES },
            example: ['dog'],
          },
          emergency: { type: 'boolean', default: false, example: true },
          image: schemaRef('Image'),
          ...timestamps(),
        },
      },

      SystemSettings: {
        type: 'object',
        description: 'Singleton document; the first row created is the only one ever used.',
        properties: {
          id: objectId('Settings id.'),
          adminNotifications: { type: 'boolean', default: true, example: true },
          vetApplications: { type: 'boolean', default: true, example: true },
          maintenanceMode: { type: 'boolean', default: false, example: false },
          ...timestamps(),
        },
      },

      AuthResponse: {
        type: 'object',
        description: 'Returned by register and login.',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              user: schemaRef('User'),
              token: {
                type: 'string',
                description: 'JWT to send as `Authorization: Bearer <token>`.',
                example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2NjVmMWMyYSJ9.7bQ1x',
              },
            },
          },
        },
      },
    },

    responses: {
      BadRequest: {
        description: 'The request was rejected: missing field, bad value or failed validation.',
        content: jsonContent(schemaRef('ErrorResponse'), {
          success: false,
          message: 'Validation failed',
          details: ['Pet name is required'],
        }),
      },
      Unauthorized: {
        description: 'No bearer token, an invalid or expired token, or wrong credentials.',
        content: jsonContent(schemaRef('ErrorResponse'), {
          success: false,
          message: 'Authentication token missing',
        }),
      },
      Forbidden: {
        description: 'Authenticated but not allowed to touch this resource.',
        content: jsonContent(schemaRef('ErrorResponse'), {
          success: false,
          message: 'You do not have access to this resource',
        }),
      },
      NotFound: {
        description: 'No such document, or it is not visible to the caller.',
        content: jsonContent(schemaRef('ErrorResponse'), {
          success: false,
          message: 'Resource not found',
        }),
      },
      Conflict: {
        description: 'The request clashes with the current state of the resource.',
        content: jsonContent(schemaRef('ErrorResponse'), {
          success: false,
          message: 'An account with this email already exists',
        }),
      },
    },
  },

  paths: {
    /* ------------------------------------------------------------------ Health */
    '/health': {
      get: {
        tags: ['Health'],
        operationId: 'healthCheck',
        summary: 'Service health',
        description:
          'Public. Reports whether MongoDB is connected and whether Cloudinary credentials are ' +
          'configured. Answers 503 while the database is disconnected, which makes it usable as ' +
          'a platform health probe.',
        security: [],
        responses: {
          200: {
            description: 'The service and its database are healthy.',
            content: jsonContent(
              {
                type: 'object',
                properties: {
                  status: { type: 'string', enum: ['ok', 'degraded'], example: 'ok' },
                  service: { type: 'string', example: 'smart-petcare-api' },
                  database: {
                    type: 'string',
                    enum: ['connected', 'disconnected'],
                    example: 'connected',
                  },
                  cloudinary: {
                    type: 'string',
                    enum: ['configured', 'not configured'],
                    example: 'configured',
                  },
                  timestamp: dateTime('Server time when the probe ran.'),
                },
              },
              {
                status: 'ok',
                service: 'smart-petcare-api',
                database: 'connected',
                cloudinary: 'configured',
                timestamp: '2026-08-09T14:03:11.204Z',
              }
            ),
          },
          503: {
            description: 'The database is disconnected; the body reports status "degraded".',
            content: jsonContent(
              { type: 'object' },
              {
                status: 'degraded',
                service: 'smart-petcare-api',
                database: 'disconnected',
                cloudinary: 'not configured',
                timestamp: '2026-08-09T14:03:11.204Z',
              }
            ),
          },
        },
      },
    },

    /* -------------------------------------------------------------------- Auth */
    '/auth/register': {
      post: {
        tags: ['Auth'],
        operationId: 'register',
        summary: 'Create an account',
        description:
          'Public. Creates an owner or vet account and returns a usable token straight away. ' +
          'Registering with role "admin" is refused with 403. A vet account is created with ' +
          'vetApprovalStatus "pending" and cannot log in again until an admin approves it, even ' +
          'though this call still returns a token.',
        security: [],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['name', 'email', 'password'],
              properties: {
                name: { type: 'string', example: 'Ayesha Khan' },
                email: { type: 'string', format: 'email', example: 'ayesha@example.com' },
                password: { type: 'string', minLength: 8, example: 'Sup3rSecret!' },
                phone: { type: 'string', example: '+923001234567' },
                role: {
                  type: 'string',
                  enum: ['owner', 'vet'],
                  default: 'owner',
                  example: 'owner',
                },
              },
            },
            {
              name: 'Ayesha Khan',
              email: 'ayesha@example.com',
              password: 'Sup3rSecret!',
              phone: '+923001234567',
              role: 'owner',
            }
          ),
        },
        responses: {
          201: {
            description: 'Account created.',
            content: jsonContent(schemaRef('AuthResponse')),
          },
          400: responseRef('BadRequest'),
          403: {
            description: 'Admin accounts cannot be self-registered.',
            content: jsonContent(schemaRef('ErrorResponse')),
          },
          409: responseRef('Conflict'),
        },
      },
    },

    '/auth/login': {
      post: {
        tags: ['Auth'],
        operationId: 'login',
        summary: 'Log in',
        description:
          'Public. Returns the user and a JWT. Answers 401 for an unknown email or a wrong ' +
          'password (deliberately the same message for both), and 403 for a suspended account ' +
          'or a vet account that has not been approved yet.',
        security: [],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['email', 'password'],
              properties: {
                email: { type: 'string', format: 'email', example: 'ayesha@example.com' },
                password: { type: 'string', example: 'Sup3rSecret!' },
              },
            },
            { email: 'ayesha@example.com', password: 'Sup3rSecret!' }
          ),
        },
        responses: {
          200: { description: 'Logged in.', content: jsonContent(schemaRef('AuthResponse')) },
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/auth/forgot-password': {
      post: {
        tags: ['Auth'],
        operationId: 'forgotPassword',
        summary: 'Start a password reset',
        description:
          'Public. Always answers 200 with the same body whether or not the email belongs to an ' +
          'account, so the endpoint cannot be used to enumerate accounts. When the server runs ' +
          'with NODE_ENV=development the response also carries the reset `code`, which makes the ' +
          'flow testable without an email provider; it is never returned in production.',
        security: [],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['email'],
              properties: {
                email: { type: 'string', format: 'email', example: 'ayesha@example.com' },
              },
            },
            { email: 'ayesha@example.com' }
          ),
        },
        responses: {
          200: {
            description: 'Request accepted. Identical for known and unknown emails.',
            content: jsonContent(
              envelope({
                type: 'object',
                properties: {
                  message: {
                    type: 'string',
                    example: 'If that email is registered, a reset code has been sent.',
                  },
                  code: {
                    type: 'string',
                    description: 'Only present when NODE_ENV=development.',
                    example: '482913',
                  },
                },
              }),
              {
                success: true,
                data: {
                  message: 'If that email is registered, a reset code has been sent.',
                  code: '482913',
                },
              }
            ),
          },
          400: responseRef('BadRequest'),
        },
      },
    },

    '/auth/verify-reset-code': {
      post: {
        tags: ['Auth'],
        operationId: 'verifyResetCode',
        summary: 'Check a reset code',
        description:
          'Public. Confirms that a reset code is valid and has not expired, so the client can ' +
          'move to the new-password step before asking the user to type one. Answers 400 for an ' +
          'unknown, already used or expired code.',
        security: [],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['email', 'code'],
              properties: {
                email: { type: 'string', format: 'email', example: 'ayesha@example.com' },
                code: { type: 'string', example: '482913' },
              },
            },
            { email: 'ayesha@example.com', code: '482913' }
          ),
        },
        responses: {
          200: okObject('The code is valid.', {
            message: { type: 'string', example: 'Code verified' },
          }),
          400: {
            description: 'The code is invalid or has expired.',
            content: jsonContent(schemaRef('ErrorResponse'), {
              success: false,
              message: 'Reset code is invalid or has expired',
            }),
          },
        },
      },
    },

    '/auth/reset-password': {
      post: {
        tags: ['Auth'],
        operationId: 'resetPassword',
        summary: 'Set a new password with a reset code',
        description:
          'Public. Consumes the reset code and replaces the password. Answers 400 when the code ' +
          'is invalid or expired, or when the new password is shorter than 8 characters.',
        security: [],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['email', 'code', 'password'],
              properties: {
                email: { type: 'string', format: 'email', example: 'ayesha@example.com' },
                code: { type: 'string', example: '482913' },
                password: { type: 'string', minLength: 8, example: 'BrandNewPass1' },
              },
            },
            { email: 'ayesha@example.com', code: '482913', password: 'BrandNewPass1' }
          ),
        },
        responses: {
          200: okObject('The password was changed.', {
            message: { type: 'string', example: 'Password has been reset' },
          }),
          400: {
            description: 'Invalid or expired code, or a password shorter than 8 characters.',
            content: jsonContent(schemaRef('ErrorResponse')),
          },
        },
      },
    },

    '/auth/change-password': {
      post: {
        tags: ['Auth'],
        operationId: 'changePassword',
        summary: 'Change your own password',
        description:
          'Requires authentication. Any signed-in user may change their own password by proving ' +
          'the current one. Answers 401 when the current password is wrong and 400 when the new ' +
          'password is shorter than 8 characters.',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['currentPassword', 'newPassword'],
              properties: {
                currentPassword: { type: 'string', example: 'Sup3rSecret!' },
                newPassword: { type: 'string', minLength: 8, example: 'BrandNewPass1' },
              },
            },
            { currentPassword: 'Sup3rSecret!', newPassword: 'BrandNewPass1' }
          ),
        },
        responses: {
          200: okObject('The password was changed.', {
            message: { type: 'string', example: 'Password updated' },
          }),
          400: {
            description: 'The new password is shorter than 8 characters.',
            content: jsonContent(schemaRef('ErrorResponse')),
          },
          401: {
            description: 'Missing token, or the current password is wrong.',
            content: jsonContent(schemaRef('ErrorResponse'), {
              success: false,
              message: 'Current password is incorrect',
            }),
          },
        },
      },
    },

    '/auth/me': {
      get: {
        tags: ['Auth'],
        operationId: 'getCurrentUser',
        summary: 'Read the signed-in account',
        description: 'Requires authentication. Returns the caller, without the password.',
        responses: {
          200: okItem('The signed-in account.', 'User'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
      patch: {
        tags: ['Auth'],
        operationId: 'updateCurrentUser',
        summary: 'Update your own profile',
        description:
          'Requires authentication. Only name, phone and the vet profile fields (clinicName, ' +
          'qualification, specialty, experienceYears, consultationFeeCents) are editable; email, ' +
          'role, accountStatus and vetApprovalStatus are ignored if sent. The vet fields are ' +
          'accepted for any role but are only meaningful on a vet account.',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              properties: {
                name: { type: 'string', example: 'Ayesha Khan' },
                phone: { type: 'string', example: '+923001234567' },
                clinicName: { type: 'string', example: 'Paws & Claws Clinic' },
                qualification: { type: 'string', example: 'DVM, MPhil' },
                specialty: { type: 'string', example: 'Dermatology' },
                experienceYears: { type: 'number', example: 8 },
                consultationFeeCents: { type: 'number', example: 250000 },
              },
            },
            { name: 'Ayesha Khan', phone: '+923001234567' }
          ),
        },
        responses: {
          200: okItem('The updated account.', 'User'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/auth/me/avatar': {
      post: {
        tags: ['Auth'],
        operationId: 'uploadAvatar',
        summary: 'Upload your avatar',
        description:
          'Requires authentication. Uploads the image to Cloudinary, stores it on the account ' +
          'and deletes the previous avatar. Returns the updated account.',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['image'],
                properties: { image: IMAGE_FILE_PROPERTY },
              },
            },
          },
        },
        responses: {
          200: okItem('The account with its new avatar.', 'User'),
          400: {
            description: 'No file, an unsupported file type, or a file larger than 5 MB.',
            content: jsonContent(schemaRef('ErrorResponse'), {
              success: false,
              message: 'Image is too large. Maximum size is 5.0 MB',
            }),
          },
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          ...uploadFailureResponses(),
        },
      },
    },

    /* -------------------------------------------------------------------- Vets */
    '/vets': {
      get: {
        tags: ['Vets'],
        operationId: 'listVets',
        summary: 'List approved vets',
        description:
          'Requires authentication; any role may browse the directory. Only vets whose account ' +
          'is active and whose approval status is "approved" are ever returned, and only the ' +
          'public-safe fields (id, name, avatar, clinicName, qualification, specialty, ' +
          'experienceYears, consultationFeeCents) are included.',
        parameters: [
          queryParam('specialty', 'Exact specialty to filter by.', {
            type: 'string',
            example: 'Dermatology',
          }),
          queryParam('q', 'Free-text search across the vet name and clinic name.', {
            type: 'string',
            example: 'paws',
          }),
        ],
        responses: {
          200: okList('Approved vets matching the filters.', 'User'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/vets/specialties': {
      get: {
        tags: ['Vets'],
        operationId: 'listVetSpecialties',
        summary: 'List the specialties on offer',
        description:
          'Requires authentication. Returns the distinct specialties held by approved, active ' +
          'vets, which is what the directory filter is populated from.',
        responses: {
          200: {
            description: 'Distinct specialties.',
            content: jsonContent(
              envelope(
                { type: 'array', items: { type: 'string' } },
                { count: { type: 'integer', example: 2 } }
              ),
              { success: true, count: 2, data: ['Surgery', 'Dermatology'] }
            ),
          },
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/vets/{id}': {
      get: {
        tags: ['Vets'],
        operationId: 'getVet',
        summary: 'Read one approved vet',
        description:
          'Requires authentication. Returns the public-safe profile of a single approved, active ' +
          'vet. Answers 404 when the id is unknown, belongs to a non-vet account, or belongs to a ' +
          'vet who is not approved.',
        parameters: [idParam('Vet id.')],
        responses: {
          200: okItem('The vet profile.', 'User'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    /* -------------------------------------------------------------------- Pets */
    '/pets': {
      get: {
        tags: ['Pets'],
        operationId: 'listPets',
        summary: 'List pets',
        description:
          'Requires authentication. An owner always gets exactly their own pets. Vets and admins ' +
          'get every pet and may narrow the list with the `owner` query parameter, which is ' +
          'ignored for owners. Newest first.',
        parameters: [
          queryParam(
            'owner',
            'Filter by owner id. Honoured for vets and admins only; ignored for owners.',
            { type: 'string', example: OWNER_ID }
          ),
        ],
        responses: {
          200: okList('The visible pets.', 'Pet'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
      post: {
        tags: ['Pets'],
        operationId: 'createPet',
        summary: 'Create a pet',
        description:
          'Requires authentication. The caller becomes the owner; the owner field cannot be set ' +
          'from the request. Send JSON, or multipart/form-data with an `image` file to set the ' +
          'photo in the same call.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'species'],
                properties: {
                  name: { type: 'string', example: 'Simba' },
                  species: { type: 'string', enum: PET_SPECIES, example: 'dog' },
                  breed: { type: 'string', example: 'Labrador Retriever' },
                  sex: { type: 'string', enum: ['male', 'female', 'unknown'], example: 'male' },
                  birthDate: { type: 'string', format: 'date', example: '2021-04-18' },
                  weightKg: { type: 'number', minimum: 0, example: 24.5 },
                  color: { type: 'string', example: 'Golden' },
                  microchipId: { type: 'string', example: '900012345678901' },
                  notes: { type: 'string', example: 'Allergic to chicken.' },
                },
              },
              example: {
                name: 'Simba',
                species: 'dog',
                breed: 'Labrador Retriever',
                sex: 'male',
                birthDate: '2021-04-18',
                weightKg: 24.5,
                color: 'Golden',
                microchipId: '900012345678901',
                notes: 'Allergic to chicken.',
              },
            },
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['name', 'species'],
                properties: {
                  name: { type: 'string', example: 'Simba' },
                  species: { type: 'string', enum: PET_SPECIES, example: 'dog' },
                  breed: { type: 'string', example: 'Labrador Retriever' },
                  sex: { type: 'string', enum: ['male', 'female', 'unknown'], example: 'male' },
                  birthDate: { type: 'string', format: 'date', example: '2021-04-18' },
                  weightKg: { type: 'number', example: 24.5 },
                  color: { type: 'string', example: 'Golden' },
                  microchipId: { type: 'string', example: '900012345678901' },
                  notes: { type: 'string', example: 'Allergic to chicken.' },
                  image: IMAGE_FILE_PROPERTY,
                },
              },
            },
          },
        },
        responses: {
          201: okItem('The created pet.', 'Pet'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          ...uploadFailureResponses(),
        },
      },
    },

    '/pets/{id}': {
      get: {
        tags: ['Pets'],
        operationId: 'getPet',
        summary: 'Read a pet',
        description:
          'Requires authentication. Owners may only read their own pets (403 otherwise); vets ' +
          'and admins may read any pet.',
        parameters: [idParam('Pet id.')],
        responses: {
          200: okItem('The pet.', 'Pet'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      patch: {
        tags: ['Pets'],
        operationId: 'updatePet',
        summary: 'Update a pet',
        description:
          'Only the pet owner may edit; vets and admins can read the pet but get 403 here. ' +
          'Editable fields are name, species, breed, sex, birthDate, weightKg, color, ' +
          'microchipId and notes. Sending an `image` file as multipart replaces the photo and ' +
          'deletes the old one.',
        parameters: [idParam('Pet id.')],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'Simba' },
                  species: { type: 'string', enum: PET_SPECIES, example: 'dog' },
                  breed: { type: 'string', example: 'Labrador Retriever' },
                  sex: { type: 'string', enum: ['male', 'female', 'unknown'], example: 'male' },
                  birthDate: { type: 'string', format: 'date', example: '2021-04-18' },
                  weightKg: { type: 'number', minimum: 0, example: 25.2 },
                  color: { type: 'string', example: 'Golden' },
                  microchipId: { type: 'string', example: '900012345678901' },
                  notes: { type: 'string', example: 'Switched to grain-free food.' },
                },
              },
              example: { weightKg: 25.2, notes: 'Switched to grain-free food.' },
            },
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'Simba' },
                  species: { type: 'string', enum: PET_SPECIES, example: 'dog' },
                  breed: { type: 'string', example: 'Labrador Retriever' },
                  sex: { type: 'string', enum: ['male', 'female', 'unknown'], example: 'male' },
                  birthDate: { type: 'string', format: 'date', example: '2021-04-18' },
                  weightKg: { type: 'number', example: 25.2 },
                  color: { type: 'string', example: 'Golden' },
                  microchipId: { type: 'string', example: '900012345678901' },
                  notes: { type: 'string', example: 'Switched to grain-free food.' },
                  image: IMAGE_FILE_PROPERTY,
                },
              },
            },
          },
        },
        responses: {
          200: okItem('The updated pet.', 'Pet'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
          ...uploadFailureResponses(),
        },
      },
      delete: {
        tags: ['Pets'],
        operationId: 'deletePet',
        summary: 'Delete a pet',
        description:
          'Only the pet owner may delete. The Cloudinary photo is removed as well. Related ' +
          'reminders, vaccinations, diet plans and tracking entries are not cascaded.',
        parameters: [idParam('Pet id.')],
        responses: {
          200: okDeleted('The pet was deleted.'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/pets/{id}/image': {
      post: {
        tags: ['Pets'],
        operationId: 'uploadPetImage',
        summary: 'Replace a pet photo',
        description:
          'Only the pet owner may change the photo. The previous Cloudinary asset is deleted ' +
          'once the new one is stored.',
        parameters: [idParam('Pet id.')],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['image'],
                properties: { image: IMAGE_FILE_PROPERTY },
              },
            },
          },
        },
        responses: {
          200: okItem('The pet with its new photo.', 'Pet'),
          400: {
            description: 'No file, an unsupported file type, or a file larger than 5 MB.',
            content: jsonContent(schemaRef('ErrorResponse')),
          },
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
          ...uploadFailureResponses(),
        },
      },
    },

    /* ----------------------------------------------------------------- Uploads */
    '/uploads/{scope}': {
      post: {
        tags: ['Uploads'],
        operationId: 'uploadImage',
        summary: 'Upload a standalone image',
        description:
          'Requires authentication; any role. Uploads an image to the given Cloudinary ' +
          'subfolder and returns its stored fields, for flows that need a URL before the owning ' +
          'document exists. Nothing is persisted in MongoDB, so the caller is responsible for ' +
          'attaching or deleting the result.',
        parameters: [
          {
            name: 'scope',
            in: 'path',
            required: true,
            description: 'Cloudinary subfolder to upload into.',
            schema: { type: 'string', enum: UPLOAD_SCOPES, example: 'pets' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['image'],
                properties: { image: IMAGE_FILE_PROPERTY },
              },
            },
          },
        },
        responses: {
          201: okItem('The uploaded image.', 'Image'),
          400: {
            description: 'Unknown scope, missing file, unsupported type, or a file over 5 MB.',
            content: jsonContent(schemaRef('ErrorResponse'), {
              success: false,
              message: 'Unknown upload scope. Use one of: pets, avatars, guidance, chat, misc',
            }),
          },
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          ...uploadFailureResponses(),
        },
      },
    },

    '/uploads': {
      delete: {
        tags: ['Uploads'],
        operationId: 'deleteImage',
        summary: 'Delete an uploaded image',
        description:
          'Requires authentication; any role. Removes a Cloudinary asset by public id. The ' +
          'delete is best effort: a failure at Cloudinary is logged but still answers 200, and ' +
          'the endpoint does not check who uploaded the asset.',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['publicId'],
              properties: {
                publicId: { type: 'string', example: 'smart-petcare/pets/abc' },
              },
            },
            { publicId: 'smart-petcare/pets/abc' }
          ),
        },
        responses: {
          200: okObject('The delete was requested.', {
            publicId: { type: 'string', example: 'smart-petcare/pets/abc' },
          }),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    /* --------------------------------------------------------------- Reminders */
    '/reminders': {
      get: {
        tags: ['Reminders'],
        operationId: 'listReminders',
        summary: 'List reminders',
        description:
          'Requires authentication. Without `pet`, an owner gets the reminders of every pet they ' +
          'own while vets and admins get all reminders. With `pet`, the pet must be accessible ' +
          'to the caller. Sorted by due date, soonest first.',
        parameters: [
          petQueryParam('Restrict to one pet.'),
          queryParam('kind', 'Filter by reminder kind.', {
            type: 'string',
            enum: REMINDER_KINDS,
            example: 'medication',
          }),
          booleanStringParam(
            'upcoming',
            'Pass "true" to return only reminders that are still due in the future and not yet completed.'
          ),
        ],
        responses: {
          200: okList('The visible reminders.', 'Reminder'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      post: {
        tags: ['Reminders'],
        operationId: 'createReminder',
        summary: 'Create a reminder',
        description:
          'Only the pet owner may create reminders for a pet; vets and admins get 403 even ' +
          'though they can read them.',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['pet', 'title', 'dueAt'],
              properties: {
                pet: objectId('Pet the reminder belongs to.', PET_ID),
                kind: { type: 'string', enum: REMINDER_KINDS, example: 'medication' },
                title: { type: 'string', example: 'Evening deworming tablet' },
                dueAt: dateTime('When it falls due.'),
                repeat: {
                  type: 'string',
                  enum: ['daily', 'weekly', 'monthly', 'yearly'],
                  example: 'monthly',
                },
                completedAt: dateTime('Usually left unset at creation.'),
                notes: { type: 'string', example: 'Give with food.' },
              },
            },
            {
              pet: PET_ID,
              kind: 'medication',
              title: 'Evening deworming tablet',
              dueAt: '2026-09-01T15:00:00.000Z',
              repeat: 'monthly',
              notes: 'Give with food.',
            }
          ),
        },
        responses: {
          201: okItem('The created reminder.', 'Reminder'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/reminders/{id}/complete': {
      post: {
        tags: ['Reminders'],
        operationId: 'completeReminder',
        summary: 'Mark a reminder done',
        description:
          'Only the pet owner may complete a reminder. Stamps completedAt with the current time ' +
          'and, when the reminder repeats, immediately creates the next occurrence. The response ' +
          'returns both documents; `next` is null for a one-off reminder.',
        parameters: [idParam('Reminder id.')],
        responses: {
          200: {
            description: 'The reminder was completed.',
            content: jsonContent(
              envelope({
                type: 'object',
                properties: {
                  completed: schemaRef('Reminder'),
                  next: {
                    description: 'The newly created next occurrence, or null when not repeating.',
                    oneOf: [schemaRef('Reminder'), { type: 'object', nullable: true }],
                  },
                },
              })
            ),
          },
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/reminders/{id}': {
      get: {
        tags: ['Reminders'],
        operationId: 'getReminder',
        summary: 'Read a reminder',
        description:
          'Requires authentication. Readable by the pet owner, any vet and any admin; other ' +
          'owners get 403.',
        parameters: [idParam('Reminder id.')],
        responses: {
          200: okItem('The reminder.', 'Reminder'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      patch: {
        tags: ['Reminders'],
        operationId: 'updateReminder',
        summary: 'Update a reminder',
        description:
          'Only the pet owner may edit. Editable fields are kind, title, dueAt, repeat, ' +
          'completedAt and notes; the pet cannot be changed.',
        parameters: [idParam('Reminder id.')],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              properties: {
                kind: { type: 'string', enum: REMINDER_KINDS, example: 'appointment' },
                title: { type: 'string', example: 'Annual check-up' },
                dueAt: dateTime('When it falls due.'),
                repeat: {
                  type: 'string',
                  enum: ['daily', 'weekly', 'monthly', 'yearly'],
                  example: 'yearly',
                },
                completedAt: dateTime('Set to clear or record completion manually.'),
                notes: { type: 'string', example: 'Bring the vaccination card.' },
              },
            },
            { title: 'Annual check-up', dueAt: '2026-10-01T09:00:00.000Z' }
          ),
        },
        responses: {
          200: okItem('The updated reminder.', 'Reminder'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      delete: {
        tags: ['Reminders'],
        operationId: 'deleteReminder',
        summary: 'Delete a reminder',
        description: 'Only the pet owner may delete.',
        parameters: [idParam('Reminder id.')],
        responses: {
          200: okDeleted('The reminder was deleted.'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    /* ------------------------------------------------------------ Vaccinations */
    '/vaccinations': {
      get: {
        tags: ['Vaccinations'],
        operationId: 'listVaccinations',
        summary: 'List vaccinations',
        description:
          'Requires authentication. Without `pet`, an owner gets the records of every pet they ' +
          'own while vets and admins get all records. Sorted by administration date, newest first.',
        parameters: [
          petQueryParam('Restrict to one pet.'),
          queryParam('status', 'Filter by derived status.', {
            type: 'string',
            enum: ['completed', 'due', 'overdue'],
            example: 'due',
          }),
        ],
        responses: {
          200: okList('The visible vaccination records.', 'Vaccination'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      post: {
        tags: ['Vaccinations'],
        operationId: 'createVaccination',
        summary: 'Record a vaccination',
        description:
          'Only the pet owner may add records. `status` is always derived from nextDueAt by the ' +
          'server and is ignored if sent.',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['pet', 'vaccine', 'administeredAt'],
              properties: {
                pet: objectId('Pet that was vaccinated.', PET_ID),
                vaccine: { type: 'string', example: 'Rabies' },
                administeredAt: dateTime('When the dose was given.'),
                nextDueAt: dateTime('When the next dose is due.'),
                veterinarian: { type: 'string', example: 'Dr. Bilal Ahmed' },
                clinic: { type: 'string', example: 'Paws & Claws Clinic' },
                batchNumber: { type: 'string', example: 'RB-2291' },
              },
            },
            {
              pet: PET_ID,
              vaccine: 'Rabies',
              administeredAt: '2026-08-01T10:00:00.000Z',
              nextDueAt: '2027-08-01T10:00:00.000Z',
              veterinarian: 'Dr. Bilal Ahmed',
              clinic: 'Paws & Claws Clinic',
              batchNumber: 'RB-2291',
            }
          ),
        },
        responses: {
          201: okItem('The created record.', 'Vaccination'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/vaccinations/due': {
      get: {
        tags: ['Vaccinations'],
        operationId: 'listDueVaccinations',
        summary: 'List due and overdue vaccinations',
        description:
          'Requires authentication. Same scoping as the list endpoint but restricted to records ' +
          'whose status is "due" or "overdue", sorted by next due date, soonest first.',
        parameters: [petQueryParam('Restrict to one pet.')],
        responses: {
          200: okList('Due and overdue records.', 'Vaccination'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/vaccinations/{id}': {
      get: {
        tags: ['Vaccinations'],
        operationId: 'getVaccination',
        summary: 'Read a vaccination record',
        description: 'Readable by the pet owner, any vet and any admin.',
        parameters: [idParam('Vaccination id.')],
        responses: {
          200: okItem('The record.', 'Vaccination'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      patch: {
        tags: ['Vaccinations'],
        operationId: 'updateVaccination',
        summary: 'Update a vaccination record',
        description:
          'Only the pet owner may edit. Editable fields are vaccine, administeredAt, nextDueAt, ' +
          'veterinarian, clinic and batchNumber; status is recalculated on save.',
        parameters: [idParam('Vaccination id.')],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              properties: {
                vaccine: { type: 'string', example: 'Rabies' },
                administeredAt: dateTime('When the dose was given.'),
                nextDueAt: dateTime('When the next dose is due.'),
                veterinarian: { type: 'string', example: 'Dr. Bilal Ahmed' },
                clinic: { type: 'string', example: 'Paws & Claws Clinic' },
                batchNumber: { type: 'string', example: 'RB-2291' },
              },
            },
            { nextDueAt: '2027-09-01T10:00:00.000Z' }
          ),
        },
        responses: {
          200: okItem('The updated record.', 'Vaccination'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      delete: {
        tags: ['Vaccinations'],
        operationId: 'deleteVaccination',
        summary: 'Delete a vaccination record',
        description: 'Only the pet owner may delete.',
        parameters: [idParam('Vaccination id.')],
        responses: {
          200: okDeleted('The record was deleted.'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    /* -------------------------------------------------------------- Diet Plans */
    '/diet-plans': {
      get: {
        tags: ['Diet Plans'],
        operationId: 'listDietPlans',
        summary: 'List diet plans',
        description:
          'Requires authentication. Without `pet`, an owner gets the plans of every pet they own ' +
          'while vets and admins get all plans. Newest first.',
        parameters: [
          petQueryParam('Restrict to one pet.'),
          booleanStringParam('active', 'Pass "true" or "false" to filter by the active flag.'),
        ],
        responses: {
          200: okList('The visible diet plans.', 'DietPlan'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      post: {
        tags: ['Diet Plans'],
        operationId: 'createDietPlan',
        summary: 'Create a diet plan',
        description:
          'Only the pet owner may create plans. A plan is active by default, and creating an ' +
          'active plan deactivates every other plan for the same pet.',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['pet', 'title'],
              properties: {
                pet: objectId('Pet the plan belongs to.', PET_ID),
                title: { type: 'string', example: 'Weight management plan' },
                dailyCalories: { type: 'number', minimum: 0, example: 1100 },
                waterMl: { type: 'number', minimum: 0, example: 900 },
                items: {
                  type: 'array',
                  items: {
                    type: 'object',
                    required: ['name'],
                    properties: {
                      name: { type: 'string', example: 'Dry kibble' },
                      amount: { type: 'string', example: '150 g' },
                      time: { type: 'string', example: '08:00' },
                      notes: { type: 'string', example: 'Soak in warm water.' },
                    },
                  },
                },
                active: { type: 'boolean', default: true, example: true },
              },
            },
            {
              pet: PET_ID,
              title: 'Weight management plan',
              dailyCalories: 1100,
              waterMl: 900,
              items: [
                { name: 'Dry kibble', amount: '150 g', time: '08:00' },
                { name: 'Boiled chicken and rice', amount: '120 g', time: '19:00' },
              ],
              active: true,
            }
          ),
        },
        responses: {
          201: okItem('The created plan.', 'DietPlan'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/diet-plans/{id}/activate': {
      post: {
        tags: ['Diet Plans'],
        operationId: 'activateDietPlan',
        summary: 'Make a plan the active one',
        description:
          'Only the pet owner may activate. Sets this plan active and deactivates every other ' +
          'plan belonging to the same pet.',
        parameters: [idParam('Diet plan id.')],
        responses: {
          200: okItem('The now active plan.', 'DietPlan'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/diet-plans/{id}': {
      get: {
        tags: ['Diet Plans'],
        operationId: 'getDietPlan',
        summary: 'Read a diet plan',
        description: 'Readable by the pet owner, any vet and any admin.',
        parameters: [idParam('Diet plan id.')],
        responses: {
          200: okItem('The plan.', 'DietPlan'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      patch: {
        tags: ['Diet Plans'],
        operationId: 'updateDietPlan',
        summary: 'Update a diet plan',
        description:
          'Only the pet owner may edit. Editable fields are title, dailyCalories, waterMl, items ' +
          'and active; sending `items` replaces the whole array. Setting active to true ' +
          'deactivates the other plans for that pet.',
        parameters: [idParam('Diet plan id.')],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              properties: {
                title: { type: 'string', example: 'Maintenance plan' },
                dailyCalories: { type: 'number', minimum: 0, example: 1250 },
                waterMl: { type: 'number', minimum: 0, example: 1000 },
                items: {
                  type: 'array',
                  description: 'Replaces the whole list of items.',
                  items: {
                    type: 'object',
                    required: ['name'],
                    properties: {
                      name: { type: 'string', example: 'Dry kibble' },
                      amount: { type: 'string', example: '150 g' },
                      time: { type: 'string', example: '08:00' },
                      notes: { type: 'string', example: 'Soak in warm water.' },
                    },
                  },
                },
                active: { type: 'boolean', example: true },
              },
            },
            { title: 'Maintenance plan', dailyCalories: 1250 }
          ),
        },
        responses: {
          200: okItem('The updated plan.', 'DietPlan'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      delete: {
        tags: ['Diet Plans'],
        operationId: 'deleteDietPlan',
        summary: 'Delete a diet plan',
        description: 'Only the pet owner may delete.',
        parameters: [idParam('Diet plan id.')],
        responses: {
          200: okDeleted('The plan was deleted.'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    /* ---------------------------------------------------------------- Tracking */
    '/tracking': {
      get: {
        tags: ['Tracking'],
        operationId: 'listTrackingEntries',
        summary: 'List tracking entries',
        description:
          'Requires authentication. Without `pet`, an owner gets the entries of every pet they ' +
          'own while vets and admins get all entries. Sorted by recording time, newest first.',
        parameters: [
          petQueryParam('Restrict to one pet.'),
          queryParam('kind', 'Filter by measurement kind.', {
            type: 'string',
            enum: TRACKING_KINDS,
            example: 'weight',
          }),
          queryParam('from', 'Only entries recorded at or after this date. 400 if unparseable.', {
            type: 'string',
            format: 'date-time',
            example: '2026-07-01T00:00:00.000Z',
          }),
          queryParam('to', 'Only entries recorded at or before this date. 400 if unparseable.', {
            type: 'string',
            format: 'date-time',
            example: '2026-08-01T00:00:00.000Z',
          }),
        ],
        responses: {
          200: okList('The visible entries.', 'TrackingEntry'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      post: {
        tags: ['Tracking'],
        operationId: 'createTrackingEntry',
        summary: 'Record a measurement',
        description:
          'Only the pet owner may add entries. recordedAt defaults to the current time when it ' +
          'is not supplied.',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['pet', 'kind', 'value', 'unit'],
              properties: {
                pet: objectId('Pet being tracked.', PET_ID),
                kind: { type: 'string', enum: TRACKING_KINDS, example: 'weight' },
                value: { type: 'number', example: 24.5 },
                unit: { type: 'string', example: 'kg' },
                recordedAt: dateTime('Defaults to now.'),
                note: { type: 'string', example: 'Weighed after the morning walk.' },
              },
            },
            {
              pet: PET_ID,
              kind: 'weight',
              value: 24.5,
              unit: 'kg',
              recordedAt: '2026-08-09T07:30:00.000Z',
              note: 'Weighed after the morning walk.',
            }
          ),
        },
        responses: {
          201: okItem('The created entry.', 'TrackingEntry'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/tracking/summary': {
      get: {
        tags: ['Tracking'],
        operationId: 'getTrackingSummary',
        summary: 'Latest value per kind for one pet',
        description:
          'Requires authentication and readable access to the pet. `pet` is mandatory here: ' +
          'without it the call fails with 400. Returns one row per recorded kind with the most ' +
          'recent entry and how many entries exist, ordered by kind.',
        parameters: [
          {
            name: 'pet',
            in: 'query',
            required: true,
            description: 'Pet to summarise. Mandatory.',
            schema: { type: 'string', example: PET_ID },
          },
        ],
        responses: {
          200: {
            description: 'One row per tracked kind.',
            content: jsonContent(
              envelope({
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    kind: { type: 'string', enum: TRACKING_KINDS, example: 'weight' },
                    latest: schemaRef('TrackingEntry'),
                    count: { type: 'integer', example: 12 },
                  },
                },
              })
            ),
          },
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/tracking/{id}': {
      get: {
        tags: ['Tracking'],
        operationId: 'getTrackingEntry',
        summary: 'Read a tracking entry',
        description: 'Readable by the pet owner, any vet and any admin.',
        parameters: [idParam('Tracking entry id.')],
        responses: {
          200: okItem('The entry.', 'TrackingEntry'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      patch: {
        tags: ['Tracking'],
        operationId: 'updateTrackingEntry',
        summary: 'Update a tracking entry',
        description:
          'Only the pet owner may edit. Editable fields are kind, value, unit, recordedAt and note.',
        parameters: [idParam('Tracking entry id.')],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              properties: {
                kind: { type: 'string', enum: TRACKING_KINDS, example: 'weight' },
                value: { type: 'number', example: 24.8 },
                unit: { type: 'string', example: 'kg' },
                recordedAt: dateTime('When the measurement was taken.'),
                note: { type: 'string', example: 'Corrected reading.' },
              },
            },
            { value: 24.8, note: 'Corrected reading.' }
          ),
        },
        responses: {
          200: okItem('The updated entry.', 'TrackingEntry'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      delete: {
        tags: ['Tracking'],
        operationId: 'deleteTrackingEntry',
        summary: 'Delete a tracking entry',
        description: 'Only the pet owner may delete.',
        parameters: [idParam('Tracking entry id.')],
        responses: {
          200: okDeleted('The entry was deleted.'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    /* --------------------------------------------------------- Symptom Checks */
    '/symptom-checks': {
      get: {
        tags: ['Symptom Checks'],
        operationId: 'listSymptomChecks',
        summary: 'List symptom checks',
        description:
          'Requires authentication. Without `pet`, an owner gets the checks of every pet they ' +
          'own while vets and admins get all checks. The pet reference is populated with its ' +
          'name and species. Newest first.',
        parameters: [
          petQueryParam('Restrict to one pet.'),
          queryParam('urgency', 'Filter by assessed urgency.', {
            type: 'string',
            enum: ['low', 'medium', 'high', 'emergency'],
            example: 'high',
          }),
        ],
        responses: {
          200: okList('The visible symptom checks.', 'SymptomCheck'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      post: {
        tags: ['Symptom Checks'],
        operationId: 'createSymptomCheck',
        summary: 'Run a symptom check',
        description:
          'Only the pet owner may run a check. At least one answer is required and every answer ' +
          'needs a non-empty `symptom`. The server computes `summary` and `urgency`; both are ' +
          'ignored if sent.',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['pet', 'answers'],
              properties: {
                pet: objectId('Pet being assessed.', PET_ID),
                answers: {
                  type: 'array',
                  minItems: 1,
                  items: schemaRef('SymptomAnswer'),
                },
              },
            },
            {
              pet: PET_ID,
              answers: [
                { symptom: 'Vomiting', present: true, detail: 'Twice since last night.' },
                { symptom: 'Lethargy', present: true },
                { symptom: 'Limping', present: false },
              ],
            }
          ),
        },
        responses: {
          201: okItem('The assessed symptom check.', 'SymptomCheck'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/symptom-checks/{id}': {
      get: {
        tags: ['Symptom Checks'],
        operationId: 'getSymptomCheck',
        summary: 'Read a symptom check',
        description:
          'Readable by the pet owner, any vet and any admin. The pet reference is populated with ' +
          'its name and species.',
        parameters: [idParam('Symptom check id.')],
        responses: {
          200: okItem('The symptom check.', 'SymptomCheck'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      delete: {
        tags: ['Symptom Checks'],
        operationId: 'deleteSymptomCheck',
        summary: 'Delete a symptom check',
        description:
          'The pet owner may delete their own checks; an admin may delete any check. Vets get 403.',
        parameters: [idParam('Symptom check id.')],
        responses: {
          200: okDeleted('The symptom check was deleted.'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    /* ----------------------------------------------------------- Consultations */
    '/consultations': {
      get: {
        tags: ['Consultations'],
        operationId: 'listConsultations',
        summary: 'List consultations',
        description:
          'Requires authentication. Owners see the consultations they requested, vets the ones ' +
          'assigned to them, admins everything. The query filters can narrow that set but never ' +
          'widen it. Pet and vet references are populated. Sorted by scheduled time, newest first.',
        parameters: [
          queryParam('status', 'Filter by status.', {
            type: 'string',
            enum: CONSULTATION_STATUSES,
            example: 'scheduled',
          }),
          petQueryParam('Filter by pet id.'),
          queryParam('vet', 'Filter by vet id. Ignored for vets, who only see their own.', {
            type: 'string',
            example: VET_ID,
          }),
        ],
        responses: {
          200: okList('The visible consultations.', 'Consultation'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
      post: {
        tags: ['Consultations'],
        operationId: 'createConsultation',
        summary: 'Request a consultation',
        description:
          'Owners only; vets and admins get 403. The pet must belong to the caller and the vet ' +
          'must exist, have the vet role and be approved, otherwise the request fails with 400. ' +
          'The fee is copied from the vet profile (300000 cents when the vet has not set one) ' +
          'and cannot be supplied by the client. The consultation starts in status "requested".',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['pet', 'vet', 'reason'],
              properties: {
                pet: objectId('Pet the consultation is about.', PET_ID),
                vet: objectId('Approved vet to consult.', VET_ID),
                reason: { type: 'string', example: 'Itchy skin and hair loss on the back.' },
                scheduledAt: dateTime('Preferred appointment time.'),
              },
            },
            {
              pet: PET_ID,
              vet: VET_ID,
              reason: 'Itchy skin and hair loss on the back.',
              scheduledAt: '2026-08-15T11:00:00.000Z',
            }
          ),
        },
        responses: {
          201: okItem('The created consultation.', 'Consultation'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/consultations/{id}/messages/read': {
      post: {
        tags: ['Consultations'],
        operationId: 'markConsultationMessagesRead',
        summary: 'Mark the thread as read',
        description:
          'Open to the owner, the assigned vet and admins. Stamps readAt on every unread message ' +
          'in the thread that the caller did not send, and reports how many were updated.',
        parameters: [idParam('Consultation id.')],
        responses: {
          200: okUpdatedCount('The unread messages were marked read.'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/consultations/{id}/messages': {
      get: {
        tags: ['Consultations'],
        operationId: 'listConsultationMessages',
        summary: 'Read the chat thread',
        description:
          'Open to the owner, the assigned vet and admins. Messages are returned oldest first.',
        parameters: [idParam('Consultation id.')],
        responses: {
          200: okList('The messages in the thread.', 'ChatMessage'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      post: {
        tags: ['Consultations'],
        operationId: 'createConsultationMessage',
        summary: 'Post a chat message',
        description:
          'Open to the owner, the assigned vet and admins. A message needs text, an image, or ' +
          'both; sending neither fails with 400. Send multipart/form-data with an `image` field ' +
          'to attach a photo. Messages can be posted regardless of consultation status.',
        parameters: [idParam('Consultation id.')],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { body: { type: 'string', example: 'The rash looks worse today.' } },
              },
              example: { body: 'The rash looks worse today.' },
            },
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  body: { type: 'string', example: 'Here is a photo of the rash.' },
                  image: IMAGE_FILE_PROPERTY,
                },
              },
            },
          },
        },
        responses: {
          201: okItem('The created message.', 'ChatMessage'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
          ...uploadFailureResponses(),
        },
      },
    },

    '/consultations/{id}/status': {
      patch: {
        tags: ['Consultations'],
        operationId: 'updateConsultationStatus',
        summary: 'Move a consultation through its lifecycle',
        description:
          'Open to the owner, the assigned vet and admins, but only the vet or an admin may move ' +
          'a consultation forward; an owner may only cancel. Allowed transitions are requested ' +
          'to scheduled or cancelled, scheduled to active or cancelled, and active to completed ' +
          'or cancelled. Any transition out of completed or cancelled, or any other disallowed ' +
          'move, answers 409. startedAt and completedAt are stamped automatically.',
        parameters: [idParam('Consultation id.')],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['status'],
              properties: {
                status: { type: 'string', enum: CONSULTATION_STATUSES, example: 'scheduled' },
              },
            },
            { status: 'scheduled' }
          ),
        },
        responses: {
          200: okItem('The consultation in its new status.', 'Consultation'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
          409: responseRef('Conflict'),
        },
      },
    },

    '/consultations/{id}/report': {
      patch: {
        tags: ['Consultations'],
        operationId: 'updateConsultationReport',
        summary: 'File the consultation report',
        description:
          'Only the assigned vet or an admin may write the report; the owner gets 403. Filing a ' +
          'report on an active consultation also completes it and stamps completedAt.',
        parameters: [idParam('Consultation id.')],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['report'],
              properties: {
                report: {
                  type: 'string',
                  example:
                    'Diagnosed with atopic dermatitis. Prescribed a 14 day course of ' +
                    'antihistamines and a hypoallergenic diet.',
                },
              },
            },
            { report: 'Diagnosed with atopic dermatitis. Prescribed antihistamines for 14 days.' }
          ),
        },
        responses: {
          200: okItem('The consultation with its report.', 'Consultation'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/consultations/{id}': {
      get: {
        tags: ['Consultations'],
        operationId: 'getConsultation',
        summary: 'Read a consultation',
        description:
          'Open to the owner, the assigned vet and admins; anyone else gets 403. Pet and vet ' +
          'references are populated.',
        parameters: [idParam('Consultation id.')],
        responses: {
          200: okItem('The consultation.', 'Consultation'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
      patch: {
        tags: ['Consultations'],
        operationId: 'updateConsultation',
        summary: 'Edit an open consultation',
        description:
          'Only the owner or an admin may edit, and only while the status is "requested" or ' +
          '"scheduled"; editing later answers 409. Only reason and scheduledAt can be changed.',
        parameters: [idParam('Consultation id.')],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              properties: {
                reason: { type: 'string', example: 'Itching has spread to the ears.' },
                scheduledAt: dateTime('New preferred appointment time.'),
              },
            },
            {
              reason: 'Itching has spread to the ears.',
              scheduledAt: '2026-08-16T09:30:00.000Z',
            }
          ),
        },
        responses: {
          200: okItem('The updated consultation.', 'Consultation'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
          409: responseRef('Conflict'),
        },
      },
      delete: {
        tags: ['Consultations'],
        operationId: 'deleteConsultation',
        summary: 'Delete a consultation',
        description:
          'Admins only. Removes the consultation and every chat message attached to it. Linked ' +
          'payments are left untouched.',
        parameters: [idParam('Consultation id.')],
        responses: {
          200: okDeleted('The consultation and its messages were deleted.'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    /* ---------------------------------------------------------------- Payments */
    '/payments': {
      get: {
        tags: ['Payments'],
        operationId: 'listPayments',
        summary: 'List payments',
        description:
          'Requires authentication. Owners and vets only ever see their own payments; admins see ' +
          'everything and may filter by user. Newest first.',
        parameters: [
          queryParam('user', 'Filter by paying user. Admins only; ignored for other roles.', {
            type: 'string',
            example: OWNER_ID,
          }),
          queryParam('status', 'Filter by payment status.', {
            type: 'string',
            enum: PAYMENT_STATUSES,
            example: 'paid',
          }),
          queryParam('consultation', 'Filter by the consultation being paid for.', {
            type: 'string',
            example: CONSULTATION_ID,
          }),
        ],
        responses: {
          200: okList('The visible payments.', 'Payment'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
      post: {
        tags: ['Payments'],
        operationId: 'createPayment',
        summary: 'Create a payment',
        description:
          'Requires authentication. The payment is always recorded against the caller and always ' +
          'starts as "pending"; only an admin may set a different `user` or an initial `status`. ' +
          'When `consultation` is given it must exist and, for a non-admin, belong to the caller, ' +
          'and it must not already have a settled payment (409 if it does).',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['amountCents', 'methodLabel'],
              properties: {
                consultation: objectId('Consultation being paid for.', CONSULTATION_ID),
                amountCents: { type: 'number', minimum: 0, example: 250000 },
                currency: { type: 'string', default: 'PKR', example: 'PKR' },
                methodLabel: { type: 'string', example: 'JazzCash' },
                status: {
                  type: 'string',
                  enum: PAYMENT_STATUSES,
                  description: 'Admins only; forced to "pending" for everyone else.',
                  example: 'pending',
                },
                user: objectId('Admins only: record the payment against another user.', OWNER_ID),
              },
            },
            {
              consultation: CONSULTATION_ID,
              amountCents: 250000,
              currency: 'PKR',
              methodLabel: 'JazzCash',
            }
          ),
        },
        responses: {
          201: okItem('The created payment.', 'Payment'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
          409: responseRef('Conflict'),
        },
      },
    },

    '/payments/{id}/status': {
      patch: {
        tags: ['Payments'],
        operationId: 'updatePaymentStatus',
        summary: 'Change a payment status',
        description:
          'Admins may set any status. A non-admin may only cancel their own payment and only ' +
          'while it is still pending, otherwise 403 or 409. Marking a payment "refunded" requires ' +
          'it to be "paid", and marking it "paid" fails with 409 if its consultation already has ' +
          'another settled payment.',
        parameters: [idParam('Payment id.')],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['status'],
              properties: {
                status: { type: 'string', enum: PAYMENT_STATUSES, example: 'paid' },
              },
            },
            { status: 'paid' }
          ),
        },
        responses: {
          200: okItem('The updated payment.', 'Payment'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
          409: responseRef('Conflict'),
        },
      },
    },

    '/payments/{id}/refund': {
      post: {
        tags: ['Payments'],
        operationId: 'refundPayment',
        summary: 'Refund a payment',
        description: 'Admins only. The payment must be "paid", otherwise the call answers 409.',
        parameters: [idParam('Payment id.')],
        responses: {
          200: okItem('The refunded payment.', 'Payment'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
          409: responseRef('Conflict'),
        },
      },
    },

    '/payments/{id}': {
      get: {
        tags: ['Payments'],
        operationId: 'getPayment',
        summary: 'Read a payment',
        description: 'The paying user or an admin; anyone else gets 403.',
        parameters: [idParam('Payment id.')],
        responses: {
          200: okItem('The payment.', 'Payment'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    /* ------------------------------------------------------------------ Alerts */
    '/alerts': {
      get: {
        tags: ['Alerts'],
        operationId: 'listAlerts',
        summary: 'List alerts',
        description:
          'Requires authentication. Owners and vets see only the alerts addressed to them; ' +
          'admins see everyone\u2019s and may filter by owner. Newest first.',
        parameters: [
          queryParam('owner', 'Filter by owner. Admins only; ignored for other roles.', {
            type: 'string',
            example: OWNER_ID,
          }),
          queryParam('severity', 'Filter by severity.', {
            type: 'string',
            enum: ['info', 'warning', 'critical'],
            example: 'warning',
          }),
          booleanStringParam('unread', 'Pass "true" to return only alerts that are still unread.'),
        ],
        responses: {
          200: okList('The visible alerts.', 'PetAlert'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
      post: {
        tags: ['Alerts'],
        operationId: 'createAlert',
        summary: 'Create an alert',
        description:
          'Requires authentication. The alert is addressed to the caller unless a different ' +
          '`owner` is supplied, which only vets and admins may do. When `pet` is given it must ' +
          'exist and belong to the alert owner.',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['title', 'message'],
              properties: {
                owner: objectId('Target owner. Vets and admins only.', OWNER_ID),
                pet: objectId('Related pet, which must belong to the alert owner.', PET_ID),
                title: { type: 'string', example: 'Weight climbing' },
                message: { type: 'string', example: 'Simba has gained 2 kg in the last month.' },
                severity: {
                  type: 'string',
                  enum: ['info', 'warning', 'critical'],
                  default: 'info',
                  example: 'warning',
                },
              },
            },
            {
              pet: PET_ID,
              title: 'Weight climbing',
              message: 'Simba has gained 2 kg in the last month.',
              severity: 'warning',
            }
          ),
        },
        responses: {
          201: okItem('The created alert.', 'PetAlert'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/alerts/read-all': {
      post: {
        tags: ['Alerts'],
        operationId: 'markAllAlertsRead',
        summary: 'Mark all your alerts read',
        description:
          'Requires authentication. Always acts on the caller\u2019s own alerts, including for ' +
          'admins, and reports how many were updated.',
        responses: {
          200: okUpdatedCount('The unread alerts were marked read.'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/alerts/{id}/read': {
      patch: {
        tags: ['Alerts'],
        operationId: 'markAlertRead',
        summary: 'Mark one alert read',
        description: 'The alert owner or an admin; anyone else gets 403.',
        parameters: [idParam('Alert id.')],
        responses: {
          200: okItem('The alert with readAt set.', 'PetAlert'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/alerts/{id}': {
      delete: {
        tags: ['Alerts'],
        operationId: 'deleteAlert',
        summary: 'Delete an alert',
        description: 'The alert owner or an admin; anyone else gets 403.',
        parameters: [idParam('Alert id.')],
        responses: {
          200: okDeleted('The alert was deleted.'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    /* ----------------------------------------------------------- Notifications */
    '/notifications/preferences': {
      get: {
        tags: ['Notifications'],
        operationId: 'getNotificationPreferences',
        summary: 'Read your notification preferences',
        description:
          'Requires authentication. Creates the document with defaults on first read, so this ' +
          'endpoint never 404s.',
        responses: {
          200: okItem('The caller\u2019s preferences.', 'NotificationPreferences'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
      patch: {
        tags: ['Notifications'],
        operationId: 'updateNotificationPreferences',
        summary: 'Update your notification preferences',
        description:
          'Requires authentication. Only the listed switches are editable, and the document is ' +
          'created if it does not exist yet.',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              properties: {
                push: { type: 'boolean', example: true },
                email: { type: 'boolean', example: true },
                sms: { type: 'boolean', example: false },
                reminders: { type: 'boolean', example: true },
                healthAlerts: { type: 'boolean', example: true },
                chatMessages: { type: 'boolean', example: true },
                marketing: { type: 'boolean', example: false },
              },
            },
            { sms: false, marketing: false }
          ),
        },
        responses: {
          200: okItem('The updated preferences.', 'NotificationPreferences'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/notifications/push-token': {
      post: {
        tags: ['Notifications'],
        operationId: 'registerPushToken',
        summary: 'Register an Expo push token for this account',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['token'],
              properties: {
                token: { type: 'string', example: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]' },
              },
            },
            { token: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]' }
          ),
        },
        responses: {
          200: okObject('Token registered.', { registered: { type: 'boolean', example: true } }),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
        },
      },
      delete: {
        tags: ['Notifications'],
        operationId: 'unregisterPushToken',
        summary: 'Remove an Expo push token from this account',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['token'],
              properties: {
                token: { type: 'string', example: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]' },
              },
            },
            { token: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]' }
          ),
        },
        responses: {
          200: okObject('Token removed.', { registered: { type: 'boolean', example: false } }),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
        },
      },
    },

    '/notifications/unread-count': {
      get: {
        tags: ['Notifications'],
        operationId: 'getUnreadNotificationCount',
        summary: 'Count your unread notifications',
        description: 'Requires authentication. Counts the caller\u2019s own unread events.',
        responses: {
          200: okObject('The unread count.', {
            count: { type: 'integer', example: 4 },
          }),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/notifications/read-all': {
      post: {
        tags: ['Notifications'],
        operationId: 'markAllNotificationsRead',
        summary: 'Mark all your notifications read',
        description:
          'Requires authentication. Always acts on the caller\u2019s own events and reports how ' +
          'many were updated.',
        responses: {
          200: okUpdatedCount('The unread notifications were marked read.'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/notifications': {
      get: {
        tags: ['Notifications'],
        operationId: 'listNotifications',
        summary: 'List your notifications',
        description:
          'Requires authentication. Always scoped to the caller, admins included: there is no ' +
          'way to list another user\u2019s notifications. Newest first.',
        parameters: [
          queryParam('kind', 'Filter by event kind.', {
            type: 'string',
            enum: ['health', 'reminder', 'consultation', 'payment'],
            example: 'reminder',
          }),
          booleanStringParam('unread', 'Pass "true" to return only unread events.'),
        ],
        responses: {
          200: okList('The caller\u2019s notifications.', 'NotificationEvent'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
      post: {
        tags: ['Notifications'],
        operationId: 'createNotification',
        summary: 'Send a notification to a user',
        description:
          'Admins only. `owner` is required and names the recipient; the optional pet, reminder, ' +
          'consultation and payment ids link the event to the record it is about.',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['owner', 'kind', 'title', 'message'],
              properties: {
                owner: objectId('Recipient user id.', OWNER_ID),
                kind: {
                  type: 'string',
                  enum: ['health', 'reminder', 'consultation', 'payment'],
                  example: 'reminder',
                },
                title: { type: 'string', example: 'Vaccination due' },
                message: {
                  type: 'string',
                  example: "Simba's rabies booster is due next week.",
                },
                pet: objectId('Related pet.', PET_ID),
                reminder: objectId('Related reminder.'),
                consultation: objectId('Related consultation.', CONSULTATION_ID),
                payment: objectId('Related payment.'),
              },
            },
            {
              owner: OWNER_ID,
              kind: 'reminder',
              title: 'Vaccination due',
              message: "Simba's rabies booster is due next week.",
              pet: PET_ID,
            }
          ),
        },
        responses: {
          201: okItem('The created notification.', 'NotificationEvent'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        operationId: 'markNotificationRead',
        summary: 'Mark one notification read',
        description: 'The recipient or an admin; anyone else gets 403.',
        parameters: [idParam('Notification id.')],
        responses: {
          200: okItem('The notification with readAt set.', 'NotificationEvent'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/notifications/{id}': {
      delete: {
        tags: ['Notifications'],
        operationId: 'deleteNotification',
        summary: 'Delete a notification',
        description: 'The recipient or an admin; anyone else gets 403.',
        parameters: [idParam('Notification id.')],
        responses: {
          200: okDeleted('The notification was deleted.'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    /* ---------------------------------------------------------------- Guidance */
    '/guidance': {
      get: {
        tags: ['Guidance'],
        operationId: 'listGuidanceArticles',
        summary: 'List guidance articles',
        description:
          'Public, no token required. Filters combine; `q` is a case-insensitive match against ' +
          'the title and summary. Newest first.',
        security: [],
        parameters: [
          queryParam('category', 'Filter by category.', {
            type: 'string',
            enum: GUIDANCE_CATEGORIES,
            example: 'first-aid',
          }),
          queryParam('species', 'Only articles that apply to this species.', {
            type: 'string',
            enum: PET_SPECIES,
            example: 'dog',
          }),
          booleanStringParam('emergency', 'Pass "true" to return only emergency articles.'),
          queryParam('q', 'Case-insensitive search across title and summary.', {
            type: 'string',
            example: 'choking',
          }),
        ],
        responses: {
          200: okList('Matching articles.', 'GuidanceArticle'),
        },
      },
      post: {
        tags: ['Guidance'],
        operationId: 'createGuidanceArticle',
        summary: 'Publish a guidance article',
        description:
          'Admins only. category, title, summary and body are required. Send JSON, or ' +
          'multipart/form-data with an `image` file for the cover image; in a multipart request ' +
          '`species` is accepted as a comma separated string such as "dog,cat".',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['category', 'title', 'summary', 'body'],
                properties: {
                  category: { type: 'string', enum: GUIDANCE_CATEGORIES, example: 'first-aid' },
                  title: { type: 'string', example: 'What to do if your dog is choking' },
                  summary: {
                    type: 'string',
                    example: 'Recognise choking and act in the first minute.',
                  },
                  body: { type: 'string', example: 'Stay calm, open the mouth and look for...' },
                  species: { type: 'array', items: { type: 'string', enum: PET_SPECIES } },
                  emergency: { type: 'boolean', example: true },
                },
              },
              example: {
                category: 'first-aid',
                title: 'What to do if your dog is choking',
                summary: 'Recognise choking and act in the first minute.',
                body: 'Stay calm, open the mouth and look for a visible obstruction...',
                species: ['dog'],
                emergency: true,
              },
            },
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['category', 'title', 'summary', 'body'],
                properties: {
                  category: { type: 'string', enum: GUIDANCE_CATEGORIES, example: 'first-aid' },
                  title: { type: 'string', example: 'What to do if your dog is choking' },
                  summary: {
                    type: 'string',
                    example: 'Recognise choking and act in the first minute.',
                  },
                  body: { type: 'string', example: 'Stay calm, open the mouth and look for...' },
                  species: {
                    type: 'string',
                    description: 'Comma separated species list, for example "dog,cat".',
                    example: 'dog,cat',
                  },
                  emergency: { type: 'boolean', example: true },
                  image: IMAGE_FILE_PROPERTY,
                },
              },
            },
          },
        },
        responses: {
          201: okItem('The created article.', 'GuidanceArticle'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          ...uploadFailureResponses(),
        },
      },
    },

    '/guidance/{id}': {
      get: {
        tags: ['Guidance'],
        operationId: 'getGuidanceArticle',
        summary: 'Read a guidance article',
        description: 'Public, no token required.',
        security: [],
        parameters: [idParam('Article id.')],
        responses: {
          200: okItem('The article.', 'GuidanceArticle'),
          400: responseRef('BadRequest'),
          404: responseRef('NotFound'),
        },
      },
      patch: {
        tags: ['Guidance'],
        operationId: 'updateGuidanceArticle',
        summary: 'Update a guidance article',
        description:
          'Admins only. Editable fields are category, title, summary, body, emergency and ' +
          'species. Uploading a new `image` replaces the cover and deletes the previous asset.',
        parameters: [idParam('Article id.')],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  category: { type: 'string', enum: GUIDANCE_CATEGORIES, example: 'emergency' },
                  title: { type: 'string', example: 'What to do if your dog is choking' },
                  summary: { type: 'string', example: 'Act within the first minute.' },
                  body: { type: 'string', example: 'Stay calm, open the mouth...' },
                  species: { type: 'array', items: { type: 'string', enum: PET_SPECIES } },
                  emergency: { type: 'boolean', example: true },
                },
              },
              example: { summary: 'Act within the first minute.', emergency: true },
            },
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  category: { type: 'string', enum: GUIDANCE_CATEGORIES, example: 'emergency' },
                  title: { type: 'string', example: 'What to do if your dog is choking' },
                  summary: { type: 'string', example: 'Act within the first minute.' },
                  body: { type: 'string', example: 'Stay calm, open the mouth...' },
                  species: {
                    type: 'string',
                    description: 'Comma separated species list, for example "dog,cat".',
                    example: 'dog,cat',
                  },
                  emergency: { type: 'boolean', example: true },
                  image: IMAGE_FILE_PROPERTY,
                },
              },
            },
          },
        },
        responses: {
          200: okItem('The updated article.', 'GuidanceArticle'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
          ...uploadFailureResponses(),
        },
      },
      delete: {
        tags: ['Guidance'],
        operationId: 'deleteGuidanceArticle',
        summary: 'Delete a guidance article',
        description: 'Admins only. The cover image is removed from Cloudinary as well.',
        parameters: [idParam('Article id.')],
        responses: {
          200: okDeleted('The article was deleted.'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    /* ------------------------------------------------------------------- Admin */
    '/admin/stats': {
      get: {
        tags: ['Admin'],
        operationId: 'getAdminStats',
        summary: 'Dashboard statistics',
        description:
          'Admins only. Aggregates user counts by role, total pets, consultation counts by ' +
          'status, settled revenue in cents and the number of vet applications waiting.',
        responses: {
          200: {
            description: 'Platform statistics.',
            content: jsonContent(
              envelope({
                type: 'object',
                properties: {
                  users: {
                    type: 'object',
                    properties: {
                      total: { type: 'integer', example: 143 },
                      owners: { type: 'integer', example: 120 },
                      vets: { type: 'integer', example: 21 },
                      admins: { type: 'integer', example: 2 },
                    },
                  },
                  pets: { type: 'integer', example: 208 },
                  consultations: {
                    type: 'object',
                    properties: {
                      total: { type: 'integer', example: 87 },
                      requested: { type: 'integer', example: 5 },
                      scheduled: { type: 'integer', example: 9 },
                      active: { type: 'integer', example: 2 },
                      completed: { type: 'integer', example: 66 },
                      cancelled: { type: 'integer', example: 5 },
                    },
                  },
                  revenueCents: {
                    type: 'integer',
                    description: 'Sum of amountCents across payments in the "paid" state.',
                    example: 16500000,
                  },
                  pendingVetApprovals: { type: 'integer', example: 3 },
                },
              })
            ),
          },
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/admin/vet-approvals': {
      get: {
        tags: ['Admin'],
        operationId: 'listVetApprovals',
        summary: 'List vets waiting for approval',
        description:
          'Admins only. Returns every vet account whose vetApprovalStatus is still "pending", ' +
          'newest first.',
        responses: {
          200: okList('Pending vet applications.', 'User'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/admin/vet-approvals/{id}': {
      patch: {
        tags: ['Admin'],
        operationId: 'decideVetApproval',
        summary: 'Approve or reject a vet',
        description:
          'Admins only. `status` must be "approved" or "rejected". Fails with 400 if the account ' +
          'is not a vet. Only an approved vet can log in.',
        parameters: [idParam('Vet account id.')],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['status'],
              properties: {
                status: { type: 'string', enum: ['approved', 'rejected'], example: 'approved' },
              },
            },
            { status: 'approved' }
          ),
        },
        responses: {
          200: okItem('The vet account after the decision.', 'User'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/admin/settings': {
      get: {
        tags: ['Admin'],
        operationId: 'getSystemSettings',
        summary: 'Read the system settings',
        description:
          'Admins only. Settings are a singleton; the document is created with defaults on first ' +
          'read.',
        responses: {
          200: okItem('The system settings.', 'SystemSettings'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
      patch: {
        tags: ['Admin'],
        operationId: 'updateSystemSettings',
        summary: 'Update the system settings',
        description:
          'Admins only. Only adminNotifications, vetApplications and maintenanceMode are ' +
          'editable, and each supplied value is coerced to a boolean.',
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              properties: {
                adminNotifications: { type: 'boolean', example: true },
                vetApplications: { type: 'boolean', example: true },
                maintenanceMode: { type: 'boolean', example: false },
              },
            },
            { maintenanceMode: false, vetApplications: true }
          ),
        },
        responses: {
          200: okItem('The updated settings.', 'SystemSettings'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/admin/users': {
      get: {
        tags: ['Admin'],
        operationId: 'listUsers',
        summary: 'List users',
        description:
          'Admins only. Filters combine; `q` is a case-insensitive match against name and email. ' +
          'Newest first. Passwords are never included.',
        parameters: [
          queryParam('role', 'Filter by role.', {
            type: 'string',
            enum: ['owner', 'vet', 'admin'],
            example: 'vet',
          }),
          queryParam('status', 'Filter by account status.', {
            type: 'string',
            enum: ['active', 'suspended'],
            example: 'active',
          }),
          queryParam('q', 'Case-insensitive search across name and email.', {
            type: 'string',
            example: 'ayesha',
          }),
        ],
        responses: {
          200: okList('Matching users.', 'User'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
        },
      },
    },

    '/admin/users/{id}': {
      get: {
        tags: ['Admin'],
        operationId: 'getUser',
        summary: 'Read any user',
        description: 'Admins only.',
        parameters: [idParam('User id.')],
        responses: {
          200: okItem('The user.', 'User'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
        },
      },
    },

    '/admin/users/{id}/status': {
      patch: {
        tags: ['Admin'],
        operationId: 'updateUserStatus',
        summary: 'Activate or suspend a user',
        description:
          'Admins only. `accountStatus` must be "active" or "suspended". An admin cannot suspend ' +
          'their own account (409). A suspended user is rejected with 403 on every authenticated ' +
          'request and cannot log in.',
        parameters: [idParam('User id.')],
        requestBody: {
          required: true,
          content: jsonContent(
            {
              type: 'object',
              required: ['accountStatus'],
              properties: {
                accountStatus: {
                  type: 'string',
                  enum: ['active', 'suspended'],
                  example: 'suspended',
                },
              },
            },
            { accountStatus: 'suspended' }
          ),
        },
        responses: {
          200: okItem('The user after the status change.', 'User'),
          400: responseRef('BadRequest'),
          401: responseRef('Unauthorized'),
          403: responseRef('Forbidden'),
          404: responseRef('NotFound'),
          409: responseRef('Conflict'),
        },
      },
    },
  },
};
