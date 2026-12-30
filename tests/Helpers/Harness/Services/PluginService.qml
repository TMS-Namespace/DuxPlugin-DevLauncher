// PluginService.qml - Preserve Dux in-memory settings state across test page reloads.
// Rules: Stands in for Dux's PluginService singleton and must keep its trigger and global variable methods; global variables are held in memory and replaced, not changed in place, on each write.
pragma Singleton

import QtQuick

QtObject {
    property var globalVars: ({
    })
    property var pluginTriggersById: ({
        "anotherPlugin": "!",
        "devLauncher": "`"
    })

    // Return the installed launcher plugins, keyed by plugin identifier.
    function getLauncherPlugins() {
        return {
            "anotherPlugin": {
            },
            "devLauncher": {
            }
        };
    }

    // Return the trigger of a plugin, or an empty string when it has none.
    function getPluginTrigger(pluginId) {
        return pluginTriggersById[pluginId] || "";
    }

    // Return a plugin's global variable, or the default when it is not set.
    function getGlobalVar(pluginId, name, defaultValue) {
        const values = globalVars[pluginId] || {
        };
        return name in values ? values[name] : defaultValue;
    }

    // Store a plugin's global variable by replacing the whole map, so bindings see the change.
    function setGlobalVar(pluginId, name, value) {
        const updated = Object.assign({
        }, globalVars);
        updated[pluginId] = Object.assign({
        }, updated[pluginId] || {
        }, {
            [name]: value
        });
        globalVars = updated;
    }

}
