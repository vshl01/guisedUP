import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {PostCard} from '../src/components/PostCard';
import type {Post} from '../src/api/types';

const base: Post = {
  id: 1,
  body: 'spent last week backpacking through the mountains in nepal',
  image_url: null,
  has_filter: false,
  authenticity_score: 0.98,
  reaction_count: 2,
  created_at: new Date().toISOString(),
  author: {id: 2, name: 'Sam Okonkwo', username: 'sam', avatar_url: null},
};

async function render(post: Post) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(<PostCard post={post} onReact={async () => {}} />);
  });
  return tree;
}

it('feed posts expose a "Why this" ranking affordance', async () => {
  const tree = await render({
    ...base,
    ranking: {
      score: 0.77,
      similarity: 0.74,
      relationship: 1,
      authenticity: 0.98,
      recency: 0.06,
    },
  });
  expect(JSON.stringify(tree.toJSON())).toContain('Why this');
});

it('search results show a semantic % match instead of the ranking toggle', async () => {
  const tree = await render({...base, similarity: 0.82});
  const text = JSON.stringify(tree.toJSON());
  expect(text).toContain('% match');
  expect(text).toContain('82');
  expect(text).not.toContain('Why this');
});
