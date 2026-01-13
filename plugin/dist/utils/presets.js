"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRESETS = void 0;
exports.PRESETS = [
    {
        id: 'marker-black',
        name: 'Marker Redaction',
        category: 'human',
        textMode: 'hidden',
        style: {
            fillColor: { r: 0, g: 0, b: 0 },
            fillOpacity: 0.85,
            cornerRadius: 2,
            padding: { top: 2, right: 4, bottom: 2, left: 4 },
            rotationVariance: 2,
            heightVariance: 3
        }
    },
    {
        id: 'pdf-bar',
        name: 'PDF Black Bar',
        category: 'digital',
        textMode: 'hidden',
        style: {
            fillColor: { r: 0, g: 0, b: 0 },
            fillOpacity: 1,
            cornerRadius: 0,
            padding: { top: 0, right: 0, bottom: 0, left: 0 }
        }
    },
    {
        id: 'label-negative',
        name: 'Label Block (Negative)',
        category: 'digital',
        textMode: 'negative',
        style: {
            fillColor: { r: 0.1, g: 0.1, b: 0.1 },
            fillOpacity: 1,
            textColor: { r: 1, g: 1, b: 1 },
            textOpacity: 1,
            cornerRadius: 4,
            padding: { top: 4, right: 8, bottom: 4, left: 8 }
        }
    }
];
