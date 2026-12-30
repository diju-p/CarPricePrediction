// Shared settings and helper functions.
const API = "";

const $ = id => document.getElementById(id);
const money = value => "₹" + Math.round(value).toLocaleString("en-IN");
const pretty = value => String(value).replace(/\b[a-z]/g, letter => letter.toUpperCase());

// Fill a <select> with options.
const options = (element, values, format = value => value) =>
  element.replaceChildren(...values.map(value => new Option(format(value), value)));
