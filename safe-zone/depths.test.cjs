'use strict';
// A bot with the ordinary controls walks through the last two areas.
const test = require('node:test');
const { proof } = require('./bot.cjs');
for (let i = 6; i < 12; i++) proof(test, i);
