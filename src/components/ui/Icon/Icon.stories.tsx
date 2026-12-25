import type { Meta, StoryObj } from '@storybook/react';
import Icon from './Icon';
import { ICONS, type IconName } from './icons';

const names = Object.keys(ICONS) as IconName[];

const meta: Meta<typeof Icon> = {
  title: 'UI/Icon',
  component: Icon,
  parameters: { backgrounds: { default: 'dark' } },
  argTypes: { name: { control: 'select', options: names } },
};

export default meta;
type Story = StoryObj<typeof Icon>;

const sheet = (props: { size: number; tone?: 'dark' }, background?: string) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, padding: 24, background }}>
    {names.map((name) => (
      <figure key={name} style={{ margin: 0, display: 'grid', justifyItems: 'center', gap: 8 }}>
        <Icon name={name} {...props} />
        <figcaption>{name}</figcaption>
      </figure>
    ))}
  </div>
);

export const One: Story = { args: { name: 'trophy', size: 96 } };

export const EverySilverIcon: Story = {
  args: { name: 'trophy' },
  render: () => sheet({ size: 48 }),
};

export const AtReadingSize: Story = { args: { name: 'trophy' }, render: () => sheet({ size: 22 }) };

export const DarkOnSilverRows: Story = {
  args: { name: 'bin' },
  render: () => sheet({ size: 22, tone: 'dark' }, 'var(--gradient-np-row)'),
};
