export const NO_PROPERTY_IMAGE = require("../../../assets/no-property.jpg");

export const getPropertyImageSource = (url?: string | null) =>
  url ? { uri: url } : NO_PROPERTY_IMAGE;
