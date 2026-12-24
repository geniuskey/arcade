'use strict';
// A bot with the ordinary controls walks through the first two areas.
const test = require('node:test');
const { proof } = require('./bot.cjs');
for (let i = 0; i < 6; i++) proof(test, i);
