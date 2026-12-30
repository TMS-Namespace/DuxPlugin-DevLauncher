// SettingsData.qml - Minimal host signal used to refresh an active search.
// Rules: Stands in for Dux's qs.Common SettingsData singleton and must keep its settings properties and method signatures. A write to failingKey throws, so checks can simulate a failed save.
pragma Singleton

import QtQuick

QtObject {
    property var launcherPluginVisibility: ({
    })
    property var pluginSettings: ({
    })
    property string failingKey: ""
    // How many plugin settings were written, so checks can tell when a save happens.
    property int pluginSettingWrites: 0

    // Store one plugin setting in memory, or throw for the key that is set to fail.
    function setPluginSetting(pluginId, key, value) {
        if (key === failingKey)
            throw new Error("simulated settings write failure");

        pluginSettings[pluginId][key] = value;
        pluginSettingWrites++;
    }

    // Return one saved plugin setting, or the default when it is not saved.
    function getPluginSetting(pluginId, key, defaultValue) {
        const settings = pluginSettings[pluginId] || {
        };
        return settings[key] !== undefined ? settings[key] : defaultValue;
    }

}
