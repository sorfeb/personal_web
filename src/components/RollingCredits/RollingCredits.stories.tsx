import type { Meta, StoryObj } from '@storybook/react';
import RollingCredits from './RollingCredits';
import credits from '../../data/credits.json';

const meta: Meta<typeof RollingCredits> = {
  title: 'UI/RollingCredits',
  component: RollingCredits,
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof RollingCredits>;

export const Technologies: Story = {
  args: { title: 'Technologies', items: credits.technologies },
};

export const Assets: Story = {
  args: { title: 'Assets', items: credits.assets },
};
