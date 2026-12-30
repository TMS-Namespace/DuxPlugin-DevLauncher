// ConfirmModal.qml - Match Dux's confirmation callback and cancellation contract.
// Rules: Stands in for Dux's ConfirmModal and must keep the showWithOptions option names and callbacks; button 0 cancels and any other button confirms.
import QtQuick

Item {
    property bool shouldBeVisible: false
    property string confirmTitle: ""
    property string confirmMessage: ""
    property string confirmButtonText: "Confirm"
    property bool danger: false
    property var onConfirm: function() {
    }
    property var onCancel: function() {
    }

    // Take the dialog texts and callbacks from the options and show the dialog.
    function showWithOptions(options) {
        confirmTitle = options.title || "";
        confirmMessage = options.message || "";
        confirmButtonText = options.confirmText || "Confirm";
        danger = options.danger === true;
        onConfirm = options.onConfirm || function() {
        };
        onCancel = options.onCancel || function() {
        };
        shouldBeVisible = true;
    }

    // Hide the dialog and run the callback of the pressed button, as a check's way to click it.
    function _activate(button) {
        shouldBeVisible = false;
        if (button === 0)
            onCancel();
        else
            onConfirm();
    }

}
