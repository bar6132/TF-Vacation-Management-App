import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import VacationForm from '@/components/VacationForm.vue';
import { addDaysIso, todayIso } from '@/lib/dates.js';

const fill = async (wrapper, start, end) => {
  await wrapper.get('#startDate').setValue(start);
  await wrapper.get('#endDate').setValue(end);
};

describe('VacationForm', () => {
  it('emits the payload for a valid request (reason optional)', async () => {
    const wrapper = mount(VacationForm);
    const start = addDaysIso(todayIso(), 3);
    await fill(wrapper, start, addDaysIso(start, 2));
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('submit')[0][0]).toEqual({ startDate: start, endDate: addDaysIso(start, 2), reason: null });
  });

  it('accepts a one-day vacation', async () => {
    const wrapper = mount(VacationForm);
    const day = addDaysIso(todayIso(), 1);
    await fill(wrapper, day, day);
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('submit')).toHaveLength(1);
  });

  it('blocks end before start with a visible message', async () => {
    const wrapper = mount(VacationForm);
    const start = addDaysIso(todayIso(), 5);
    await fill(wrapper, start, addDaysIso(start, -1));
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('submit')).toBeUndefined();
    expect(wrapper.get('[role=alert]').text()).toMatch(/on or after/);
  });

  it('blocks a start date in the past', async () => {
    const wrapper = mount(VacationForm);
    await fill(wrapper, addDaysIso(todayIso(), -2), addDaysIso(todayIso(), 2));
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('submit')).toBeUndefined();
    expect(wrapper.get('[role=alert]').text()).toMatch(/past/);
  });

  it('prefills when editing', () => {
    const wrapper = mount(VacationForm, { props: { vacation: { startDate: '2030-07-01', endDate: '2030-07-02', reason: 'Trip' } } });
    expect(wrapper.get('#reason').element.value).toBe('Trip');
    expect(wrapper.text()).toContain('Save changes');
  });

  it('previews working days while typing, without showing errors early', async () => {
    const wrapper = mount(VacationForm);
    expect(wrapper.find('[data-testid=summary]').exists()).toBe(false);
    const start = addDaysIso(todayIso(), 7);
    await fill(wrapper, start, addDaysIso(start, 6)); // always 7 calendar days
    expect(wrapper.get('[data-testid=summary]').text()).toContain('7 calendar');
    expect(wrapper.find('[role=alert]').exists()).toBe(false);
  });

  it('warns early when the request is more than the remaining days', async () => {
    const wrapper = mount(VacationForm, { props: { remaining: 1 } });
    const start = addDaysIso(todayIso(), 10);
    await fill(wrapper, start, addDaysIso(start, 13)); // 14 days => at least 10 working days
    expect(wrapper.text()).toMatch(/more than your 1 remaining day/);
  });

  it('shows the server error returned for the submission', () => {
    const wrapper = mount(VacationForm, { props: { error: 'You already have a pending request' } });
    expect(wrapper.get('[role=alert]').text()).toContain('already have');
  });
});
