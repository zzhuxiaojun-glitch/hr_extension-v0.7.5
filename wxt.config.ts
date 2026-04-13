import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "HR 助手",
    description: "HR 助手",
    version: "0.7.5",
    permissions: ["activeTab", "sidePanel", "storage"],
    host_permissions: [
      "https://hrapi.keiten-jp.com/*",
      "*://*.zhipin.com/*",
    ],
    side_panel: {
      default_path: "sidepanel.html",
    },
    action: {
      default_title: "HR 助手",
      default_popup: "popup.html",
    },
  },
});
