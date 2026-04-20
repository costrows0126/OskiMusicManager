require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const albumRoutes = require('./routes/albums');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api', albumRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

module.exports = app;
