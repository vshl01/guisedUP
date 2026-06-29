import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {PostCard} from '../src/components/PostCard';
import type {Post} from '../src/api/types';

const post: Post = {
  id: 1,
  body: 'honestly just a quiet morning with coffee',
  image_url: null,
  has_filter: false,
  authenticity_score: 0.95,
  reaction_count: 3,
  created_at: new Date().toISOString(),
  author: {id: 2, name: 'Sam Okonkwo', username: 'sam', avatar_url: null},
};

it('renders a post card with author name and body', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<PostCard post={post} onReact={async () => {}} />);
  });

  const text = JSON.stringify(tree.toJSON());
  expect(text).toContain('Sam Okonkwo');
  expect(text).toContain('honestly just a quiet morning');
  expect(text).toContain('sam'); // username, rendered as "@" + "sam"
  expect(text).toContain('just now'); // time-ago label
  expect(text).toContain('Real'); // authenticity pill for a 0.95 score
});
