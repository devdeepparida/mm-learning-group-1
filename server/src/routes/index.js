const express = require('express');

const checkinsRouter = require('./checkins');
const boardRouter = require('./board');
const advanceRouter = require('./advance');

const router = express.Router();

router.use(checkinsRouter);
router.use(boardRouter);
router.use(advanceRouter);

module.exports = router;
