// ProviderValidator.test.qml - Verify a provider that cannot start does not leave validation pending.
// Rules: Runs in the offscreen shell with real validators and fixtures; a provider that cannot start must finish validation with a failure, never stay pending.
import "../../../../../src/Plugin/JS/Contracts/Values/InstallationType.js" as InstallationType
import "../../../../../src/Plugin/JS/Contracts/Values/ValidationTargetKind.js" as ValidationTargetKind
import "../../../../../src/Plugin/QML" as Plugin
import QtQuick
import Quickshell

QtObject {
    id: checks

    required property var fixture
    property var activeValidator: null

    // Native processes must preserve Unicode, controls, quotes, and trailing spaces through resolution and checks.
    function startPathCheck(next) {
        const directory = Quickshell.env("DEV_LAUNCHER_UNICODE_ROOT");
        const executable = directory + "/code";
        const component = Qt.createComponent("file://" + fixture.pluginRoot + "/src/Plugin/QML/BackgroundWorkers/ProviderValidator.qml");
        activeValidator = component.createObject(null);
        const handler = {
            "validationPaths": function() {
                // Stub: reports the Unicode directory as the only required validation path.
                return [{
                    "path": directory,
                    "kind": ValidationTargetKind.Directory,
                    "field": "config",
                    "label": "Data",
                    "optional": false
                }];
            },
            "validationArgs": function() {
                // Stub: asks the validator to run the Unicode executable with --version.
                return [executable, "--version"];
            },
            "validateExecutable": function(output) {
                // Stub: accepts the executable only when its output reports version 1.99.0.
                return output.includes("1.99.0");
            },
            "validateArguments": function(output, errors) {
                // Stub: accepts any arguments output.
                return true;
            },
            "validateHistory": function(records) {
                // Stub: accepts any history records.
                return true;
            },
            "recents": function(callback) {
                // Stub: reports an empty history immediately and returns true.
                callback([], "");
                return true;
            }
        };
        activeValidator.finished.connect(function(accepted, message) {
            if (!checks.fixture.expect(accepted && checks.activeValidator.resolvedPath === executable, "Unicode executable or data folder validation failed: " + message))
                return ;

            checks.activeValidator.destroy();
            checks.activeValidator = null;
            next();
        });
        activeValidator.validate(handler);
    }

    // Validate and launch each real provider facade against an isolated Snap executable and history fixture.
    function startSnapCheck(type, next) {
        const provider = Plugin.ProvidersManager.candidate({
            "id": type === "vscode" ? fixture.firstIdentifier : fixture.secondIdentifier,
            "type": type,
            "name": "Snap IDE",
            "installationType": InstallationType.Snap,
            "executable": Quickshell.env("DEV_LAUNCHER_SNAP_PATH"),
            "config": fixture.fixtureRoot + (type === "vscode" ? "/Code" : "/Zed"),
            "shared": "",
            "extraArguments": []
        });
        const component = Qt.createComponent("file://" + fixture.pluginRoot + "/src/Plugin/QML/BackgroundWorkers/ProviderValidator.qml");
        const validator = component.createObject(null);
        validator.finished.connect(function(accepted, message) {
            if (!checks.fixture.expect(accepted, "Snap " + type + " validation failed: " + message))
                return ;

            provider.launch(type === "vscode" ? "/tmp/snap-code-item" : "/tmp/snap-zed-item");
            validator.destroy();
            provider.properties.destroy();
            provider.destroy();
            next();
        });
        validator.validate(provider);
    }

    // Rider validates installation metadata without opening the IDE, then reads the versioned history.
    function startRiderCheck(installationType, next) {
        const executable = installationType === InstallationType.Snap ? Quickshell.env("DEV_LAUNCHER_SNAP_PATH") : Quickshell.env("DEV_LAUNCHER_RIDER_PATH");
        const provider = Plugin.ProvidersManager.candidate({
            "id": fixture.thirdIdentifier,
            "type": "rider",
            "name": "Rider",
            "installationType": installationType,
            "executable": executable,
            "config": fixture.fixtureRoot + "/RiderConfigs",
            "extraArguments": []
        });
        const component = Qt.createComponent("file://" + fixture.pluginRoot + "/src/Plugin/QML/BackgroundWorkers/ProviderValidator.qml");
        const validator = component.createObject(null);
        validator.finished.connect(function(accepted, message) {
            if (!checks.fixture.expect(accepted && validator.resolvedPath === executable, "Rider " + installationType + " validation failed: " + message))
                return ;

            if (installationType === InstallationType.Snap)
                provider.launch("/tmp/snap-rider-item");

            validator.destroy();
            provider.properties.destroy();
            provider.destroy();
            next();
        });
        validator.validate(provider);
    }

    // Exercise the real validator with an unavailable provider facade.
    function checkUnavailableProvider() {
        const component = Qt.createComponent("file://" + fixture.pluginRoot + "/src/Plugin/QML/BackgroundWorkers/ProviderValidator.qml");
        if (!fixture.expect(component.status === Component.Ready, "validator could not load: " + component.errorString()))
            return false;

        const validator = component.createObject(null);
        // Stub: reports that the provider could not start, so validation must end with a failure.
        validator.handler = {
            "recents": function(callback) {
                return false;
            }
        };
        validator.running = true;
        let response = null;
        validator.finished.connect(function(accepted, message) {
            response = {
                "accepted": accepted,
                "message": message
            };
        });
        validator.validateRecents();
        const passed = fixture.expect(!validator.running && response && !response.accepted && response.message.includes("Could not start"), "unavailable provider left validation pending");
        validator.destroy();
        return passed;
    }

}
