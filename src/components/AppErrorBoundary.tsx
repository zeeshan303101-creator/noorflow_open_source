import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Top-level React render error boundary providing safe recovery without
 * tearing down persisted user progress or requiring an app reinstall.
 */
export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'An unexpected interface error occurred.';
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: unknown): void {
    if (__DEV__) {
      console.error('[NoorFlow ErrorBoundary]', error);
    } else {
      console.warn('[NoorFlow ErrorBoundary]', error instanceof Error ? error.message : String(error));
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <LinearGradient colors={['#FFF5F8', '#FFEBF7', '#FFF0F2']} style={styles.root}>
        <View style={styles.card}>
          <Text style={styles.overline}>NOORFLOW RECOVERY</Text>
          <Text style={styles.title}>Something paused unexpectedly</Text>
          <Text style={styles.body} numberOfLines={3}>
            Your prayer logs, streaks, and settings remain safely saved. Tap below to reload the view.
          </Text>
          {__DEV__ && this.state.errorMessage ? (
            <Text style={styles.devError} numberOfLines={3}>
              {this.state.errorMessage}
            </Text>
          ) : null}
          <TouchableOpacity style={styles.btn} onPress={this.handleReset} activeOpacity={0.85}>
            <Text style={styles.btnText}>Reload NoorFlow</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    padding: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    shadowColor: '#7E0E3E',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    gap: 10,
  },
  overline: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#8E4B63',
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: '#24191B',
  },
  body: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 19,
    color: '#564146',
  },
  devError: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#93000A',
    backgroundColor: 'rgba(255, 218, 214, 0.72)',
    padding: 8,
    borderRadius: 10,
  },
  btn: {
    marginTop: 4,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#B83B66',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
});
