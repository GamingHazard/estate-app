const { withAndroidManifest } = require("@expo/config-plugins");

const WRITE_EXTERNAL_STORAGE = "android.permission.WRITE_EXTERNAL_STORAGE";

module.exports = function withChatDownloads(config) {
  return withAndroidManifest(config, (config) => {
    const permissions = config.modResults.manifest["uses-permission"] || [];
    const permission = permissions.find(
      (entry) => entry.$["android:name"] === WRITE_EXTERNAL_STORAGE,
    );

    if (permission) {
      permission.$["android:maxSdkVersion"] = "28";
    } else {
      permissions.push({
        $: {
          "android:name": WRITE_EXTERNAL_STORAGE,
          "android:maxSdkVersion": "28",
        },
      });
    }

    config.modResults.manifest["uses-permission"] = permissions;
    return config;
  });
};
