import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ShoppingRequestForm } from '../shopping-request-form';
import { emptyItem } from '@/lib/shopping-adapters';

const LOCATIONS = [{ id: 'loc-1', name: 'Mile 12 Market' }];
const type = (label: string | RegExp, value: string, index = 0) =>
  fireEvent.change(screen.getAllByLabelText(label)[index], { target: { value } });

describe('ShoppingRequestForm', () => {
  it('posts a list with two items', async () => {
    const onSubmit = jest.fn();
    render(<ShoppingRequestForm locations={LOCATIONS} categories={[]} onSubmit={onSubmit} />);

    type('Which market?', 'loc-1');
    type('Item', 'Tomatoes');
    type('Price each (₦)', '4500');
    fireEvent.click(screen.getByRole('button', { name: /add another item/i }));
    type('Item', 'Rice', 1);
    type('Price each (₦)', '2000', 1);
    type('Quantity', '3', 1);
    type('Delivery address', '12 Admiralty Way');
    type('Area', 'Lekki Phase 1');
    expect(screen.getByText(/10,500/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Post shopping list' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].items).toMatchObject([
      { name: 'Tomatoes', quantity: 1, estimatedUnitPrice: 4500 },
      { name: 'Rice', quantity: 3, estimatedUnitPrice: 2000 },
    ]);
  });

  it('shows what is missing instead of posting', async () => {
    const onSubmit = jest.fn();
    render(<ShoppingRequestForm locations={LOCATIONS} categories={[]} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Post shopping list' }));

    expect(await screen.findByText('Choose a market')).toBeInTheDocument();
    expect(screen.getByText('Name the item')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('asks for a new market when the copied one has been retired', () => {
    render(
      <ShoppingRequestForm
        locations={LOCATIONS}
        categories={[]}
        onSubmit={jest.fn()}
        initial={{
          locationId: 'gone',
          address: 'x',
          handoffArea: 'y',
          note: '',
          items: [{ ...emptyItem(), name: 'Yam', unit: 'tuber' }],
        }}
      />
    );
    expect(screen.getByLabelText('Which market?')).toHaveValue('');
    expect(screen.getByLabelText('Item')).toHaveValue('Yam');
    expect(screen.getByLabelText('Unit')).toHaveValue('tuber');
  });
});
