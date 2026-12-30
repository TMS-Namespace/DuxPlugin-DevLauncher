// DataStorage.qml - The only plugin object that reads and writes saved Dux plugin settings.
// Rules: This is the only object that reads or writes saved plugin settings; damaged values are backed up before a save can overwrite them.
pragma Singleton

import "../.."
import "../../../JS/Helpers/Constants.js" as Constants
import "../../../JS/Helpers/Settings/SettingsIntegrity.js" as SettingsIntegrity
import "../../../JS/Storage/RecentItemsStorage.js" as RecentItemsStorage
import "../../../JS/Storage/SettingsMigration.js" as SettingsMigration
import QtQml
import qs.Common

// The one door to saved plugin settings: loads apply format migration and damage reports, and saves are checked by reading them back.
QtObject {
    // The storage key that saves the scan folder list, which is also the key of the earliest format migration.
    readonly property string foldersStorageKey: "folders"
    property var pluginService: null
    // The keys whose damage was already reported, so each key is reported once until it is saved again.
    property var reportedDamage: ({
    })
    // Set once the folders saved in the earliest format have been converted to folder entries.
    property bool foldersMigrated: false

    // Attach the host service after it becomes available to any plugin surface.
    function configure(service) {
        if (service)
            pluginService = service;

        migrateFolders();
    }

    // Convert folders saved as plain path strings into folder entries, once, before any reader gets them. Each entry needs a
    // stable identifier, so the converted list is saved; converting on every load would give each load new identifiers.
    function migrateFolders() {
        if (foldersMigrated || !pluginService)
            return ;

        const typeId = ProvidersManager.folderTypeId();
        if (!typeId)
            return ;

        const value = pluginService.loadPluginData(Constants.pluginId, foldersStorageKey, undefined);
        if (!Array.isArray(value) || !value.some(function(item) {
            return typeof item === "string";
        })) {
            foldersMigrated = true;
            return ;
        }
        foldersMigrated = save(foldersStorageKey, SettingsMigration.folders(value, typeId));
    }

    // Decide whether a saved value is damaged. Most keys use the shape checks in SettingsIntegrity. The recent items list uses its
    // decoder instead: an entry that fails the decoder would be dropped on load, so it counts as damage and is backed up first.
    function isDamaged(key, value) {
        if (SettingsIntegrity.damaged(key, value))
            return true;

        return key === "recentItems" && RecentItemsStorage.decode(value).dropped > 0;
    }

    // Return the declared default until Dux attaches its settings service.
    function load(key, defaultValue) {
        if (!pluginService)
            return defaultValue;

        const value = pluginService.loadPluginData(Constants.pluginId, key, defaultValue);
        if (isDamaged(key, value) && !reportedDamage[key]) {
            reportedDamage[key] = true;
            ErrorHandler.report("storage", "Some saved " + key + " settings are invalid. A copy will be kept if you change them.");
        }
        // Older entries without an installation type get their provider's default here, so no reader ever sees the old format.
        return SettingsMigration.installations(key, value, function(typeId) {
            return ProvidersManager.defaultsFor(typeId).installationType;
        });
    }

    // Preserve the original value before replacing settings that normalization would discard.
    // The backup never refuses a save: an unexpected backup shape is kept under "unreadable" by SettingsIntegrity.withBackup.
    function preserveDamagedValue(key) {
        const current = SettingsData.getPluginSetting(Constants.pluginId, key, undefined);
        if (!isDamaged(key, current))
            return true;

        const previous = SettingsData.getPluginSetting(Constants.pluginId, "damagedSettingsBackup", {
        });
        const backup = SettingsIntegrity.withBackup(previous, key, current);
        SettingsData.setPluginSetting(Constants.pluginId, "damagedSettingsBackup", backup);
        return JSON.stringify(SettingsData.getPluginSetting(Constants.pluginId, "damagedSettingsBackup", null)) === JSON.stringify(backup);
    }

    // Save through Dux settings without the launcher reload emitted by savePluginData.
    function save(key, value) {
        if (!pluginService)
            return false;

        try {
            if (!preserveDamagedValue(key)) {
                Logger.error("storage", "Could not preserve damaged settings before saving.");
                return false;
            }
            SettingsData.setPluginSetting(Constants.pluginId, key, value);
            if (JSON.stringify(SettingsData.getPluginSetting(Constants.pluginId, key, null)) !== JSON.stringify(value))
                return false;

            // Usage counts, the group layout and the saved recent items do not change the results a search shows until the next search, so they announce no settings revision.
            if (key !== "usage" && key !== "expandedSettings" && key !== "recentItems")
                ScanState.announceSettingsChange(Date.now());

            delete reportedDamage[key];
            return true;
        } catch (caughtError) {
            Logger.error("storage", "Could not write the plugin setting: " + String(caughtError));
            return false;
        }
    }

}
