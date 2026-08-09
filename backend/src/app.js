const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
const routes = require('./routes');
const openapi = require('./docs/openapi');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(
  cors({
    origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((o) => o.trim()),
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  '/api/docs',
  swaggerUi.serve,
  swaggerUi.setup(openapi, {
    customSiteTitle: 'Smart PetCare API',
    swaggerOptions: { persistAuthorization: true },
  })
);
app.get('/api/docs.json', (req, res) => res.json(openapi));

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
