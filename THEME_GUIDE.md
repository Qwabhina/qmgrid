# QMGrid Theme Guide

QMGrid now supports customizable themes with CSS variables, making it easy to create light and dark themes or completely custom color schemes.

## Default Behavior

- **Light theme is the default** - The table will always use light theme regardless of system preferences
- **No automatic dark mode** - Dark theme must be explicitly enabled via JavaScript configuration

## Theme Configuration

### Setting Initial Theme

```javascript
// Light theme (default)
const grid = new QMGrid('#table', {
    data: myData,
    columns: myColumns,
    theme: 'light' // Optional, this is the default
});

// Dark theme
const grid = new QMGrid('#table', {
    data: myData,
    columns: myColumns,
    theme: 'dark'
});
```

### Programmatic Theme Control

```javascript
// Switch to dark theme
grid.setTheme('dark');

// Switch to light theme
grid.setTheme('light');

// Toggle between themes
grid.toggleTheme();

// Get current theme
const currentTheme = grid.getTheme(); // Returns 'light' or 'dark'
```

## Shared design tokens

Tables, dialogs, and the demo pages use the same CSS variables. Set the variables
on a grid or a wrapper containing it. The dialog will inherit them from the grid.

| Area | Variables |
| --- | --- |
| Typography | --qmgrid-font, --qmgrid-font-mono, --qmgrid-text-primary, --qmgrid-text-secondary, --qmgrid-text-muted |
| Surfaces and borders | --qmgrid-bg-primary, --qmgrid-bg-secondary, --qmgrid-bg-hover, --qmgrid-bg-striped, --qmgrid-bg-selected, --qmgrid-border-primary, --qmgrid-border-secondary |
| Interactive controls | --qmgrid-accent-primary, --qmgrid-accent-hover, --qmgrid-on-accent, --qmgrid-border-focus |
| Status | --qmgrid-success, --qmgrid-warning, --qmgrid-error, and their corresponding -bg variables |
| Shape and spacing | --qmgrid-radius-control, --qmgrid-radius-panel, --qmgrid-radius-dialog, --qmgrid-control-height, --qmgrid-space-1 through --qmgrid-space-5 |
| Motion | --qmgrid-motion-fast, --qmgrid-motion-enter, --qmgrid-ease |

The default values and the dark-mode overrides live in [qmgrid.css](qmgrid.css).
The stylesheet removes motion when the user requests reduced motion.

## Custom Themes

You can create completely custom themes by overriding the CSS variables:

```css
/* Custom blue theme */
.qmgrid-container.custom-blue {
    --qmgrid-bg-primary: #f0f8ff;
    --qmgrid-bg-secondary: #e6f3ff;
    --qmgrid-accent-primary: #0066cc;
    --qmgrid-accent-hover: #0052a3;
    /* Override other variables as needed */
}
```

Then apply the custom class:
```javascript
const container = document.querySelector('.qmgrid-container');
container.classList.add('custom-blue');
```

## Migration from Previous Versions

If you were relying on automatic dark mode based on system preferences:

**Before:**
```css
@media (prefers-color-scheme: dark) {
    /* Automatic dark mode */
}
```

**After:**
```javascript
// Explicitly control theme
const grid = new QMGrid('#table', {
    theme: 'dark' // or 'light'
});

// Or detect system preference and set accordingly
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
const grid = new QMGrid('#table', {
    theme: prefersDark ? 'dark' : 'light'
});
```

## Complete Example

```html
<!DOCTYPE html>
<html>
<head>
    <link rel="stylesheet" href="qmgrid.css">
</head>
<body>
    <div id="my-table"></div>
    <button onclick="toggleTheme()">Toggle Theme</button>
    
    <script src="qmgrid.js"></script>
    <script>
        const grid = new QMGrid('#my-table', {
            data: myData,
            columns: myColumns,
            theme: 'light' // Start with light theme
        });
        
        function toggleTheme() {
            grid.toggleTheme();
        }
    </script>
</body>
</html>
```

## Benefits

1. **Predictable behavior** - Always starts with light theme
2. **Full control** - Theme switching via JavaScript API
3. **Customizable** - Easy to create custom themes with CSS variables
4. **Accessible** - Maintains proper contrast ratios in both themes
5. **Performance** - No media query overhead for automatic detection