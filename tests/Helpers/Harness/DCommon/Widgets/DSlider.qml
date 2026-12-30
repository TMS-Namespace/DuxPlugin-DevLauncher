// DSlider.qml - Match Dux repository slider values and choice signal in tests.
// Rules: Stands in for Dux's DSlider widget and must keep its range and value properties and its sliderValueChanged(int) and sliderDragFinished(int) signals.
import QtQuick

Item {
    property int minimum: 0
    property int maximum: 100
    property int value: 0
    property bool wheelEnabled: true

    signal sliderValueChanged(int newValue)
    signal sliderDragFinished(int finalValue)

    height: 24
}
