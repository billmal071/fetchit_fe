import { fireEvent, render, screen } from '@testing-library/react';
import { toUiRequest } from '@/lib/handyman-adapters';
import type { ServiceRequest } from '@/types/handyman';
import { ApplyDialog } from './apply-dialog';

const job = toUiRequest({
  id: 'job-1',
  customerId: 'c1',
  title: 'Fix sink',
  status: 'OPEN',
  customer: { username: 'Bola' },
} as ServiceRequest);

function open() {
  const onSubmit = jest.fn();
  render(<ApplyDialog request={job} onClose={jest.fn()} onSubmit={onSubmit} />);
  return onSubmit;
}
const send = () => fireEvent.click(screen.getByRole('button', { name: 'Send application' }));

describe('ApplyDialog', () => {
  it('sends the price as a number, with the message', () => {
    const onSubmit = open();
    fireEvent.change(screen.getByLabelText('Your price (₦)'), { target: { value: '8,000' } });
    fireEvent.change(screen.getByLabelText('Message (optional)'), {
      target: { value: ' Tomorrow works. ' },
    });
    send();
    expect(onSubmit).toHaveBeenCalledWith(job, {
      proposedRate: 8000,
      coverMessage: 'Tomorrow works.',
    });
  });

  it('leaves out blank fields', () => {
    const onSubmit = open();
    send();
    expect(onSubmit).toHaveBeenCalledWith(job, {});
  });

  it('refuses a price that isn’t a whole amount', () => {
    const onSubmit = open();
    fireEvent.change(screen.getByLabelText('Your price (₦)'), { target: { value: 'ask me' } });
    send();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a price');
  });
});
