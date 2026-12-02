// QCB reference parity; no conversion fees are modelled in this practice site.
export const QAR_PER_USD = 3.64;
export const usdToQar = value => value * QAR_PER_USD;
export const usdCentsToQarCents = value => Math.round(value * QAR_PER_USD);
