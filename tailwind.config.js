tailwind.config = {
    theme: {
        extend: {
            colors: {
                brand: {
                    dark: '#09710D',
                    light: '#A9C44B',
                    blue: '#2E73B8',
                    gold: '#E8B11A'
                },
                surface: {
                    DEFAULT: '#FFFFFF',
                    container: '#F3F4F6',
                    'container-low': '#F9FAFB',
                    'container-lowest': '#FFFFFF',
                },
                'on-surface': '#111827',
                'on-surface-variant': '#6B7280',
                primary: '#09710D',
                'on-primary': '#FFFFFF',
                secondary: '#A9C44B',
                outline: {
                    variant: '#E5E7EB'
                },
                success: '#16a34a',
                warning: '#eab308',
                error: '#ef4444',
                paper: { blue: '#2563eb' },
                plastic: { yellow: '#eab308' },
                metal: { silver: '#6b7280' },
                glass: { teal: '#0d9488' },
                'warning-amber': '#d97706'
            },
            fontFamily: {
                sans: ['Manrope', 'Inter', 'sans-serif'],
            },
            borderRadius: {
                sm: '0.5rem',
                md: '0.75rem',
                lg: '1rem',
                xl: '1.5rem'
            }
        }
    }
}
