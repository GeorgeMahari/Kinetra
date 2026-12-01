import '@/i18n';

import { render, screen } from '@testing-library/react-native';

import { providers } from '@/test-utils/fakeBackend';

import { TodayPlanCard } from '../TodayPlanCard';

// The plan is still loading; the skeleton's breathing loop is replaced by a static box.
jest.mock('@/features/plan/usePlan', () => ({ usePlan: () => ({ isPending: true, data: undefined }) }));
jest.mock('@/components/feedback/States', () => {
  const { View: MockView } = require('react-native');
  return { Skeleton: () => <MockView testID="skeleton" /> };
});

describe('TodayPlanCard', () => {
  it('holds its place while the plan loads, so the page below does not jump', async () => {
    await render(<TodayPlanCard />, { wrapper: providers(jest.fn() as never) });
    expect(screen.getByTestId('today-plan-loading')).toBeTruthy();
    expect(screen.queryByTestId('today-plan')).toBeNull();
  });
});
