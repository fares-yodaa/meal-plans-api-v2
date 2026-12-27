const HttpError = require('./httpError');

const MAX_ID = 2147483647;

function isId(value) {
  return Number.isInteger(value) && value >= 1 && value <= MAX_ID;
}

function isWholeNumber(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function isMoney(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max && Number(value.toFixed(2)) === value;
}

function isText(value, min, max) {
  return typeof value === 'string' && value.trim().length >= min && value.trim().length <= max;
}

function checkIds(...names) {
  return (req, res, next) => {
    for (const name of names) {
      if (!/^[0-9]+$/.test(req.params[name]) || !isId(Number(req.params[name]))) {
        throw new HttpError(400, 'Invalid ID.');
      }
    }
    next();
  };
}

module.exports = { isId, isWholeNumber, isMoney, isText, checkIds };
