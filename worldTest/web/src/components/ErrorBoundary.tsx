import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '../ui/buttons/Button';
import { Typography } from '../ui/typography/Typography';

type ErrorBoundaryProps = {
    children: ReactNode;
};

type ErrorBoundaryState = {
    error: Error | null;
};

/** Prevents uncaught screen errors from blanking the 320x640 canvas. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { error: null };

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { error };
    }

    componentDidCatch(error: Error, info: ErrorInfo): void {
        console.error('Unhandled UI error:', error, info);
    }

    private handleReset = (): void => {
        this.setState({ error: null });
        window.location.assign('/');
    };

    render(): ReactNode {
        if (!this.state.error) return this.props.children;
        return (
            <div className="error-boundary">
                <Typography variant="title" color="danger" as="div">
                    Something went wrong
                </Typography>
                <Typography variant="body" color="muted" as="div">
                    {this.state.error.message}
                </Typography>
                <Button label="Return home" height="md" accent="gold" onClick={this.handleReset} />
            </div>
        );
    }
}
