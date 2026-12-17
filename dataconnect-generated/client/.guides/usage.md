# Basic Usage

Always prioritize using a supported framework over using the generated SDK
directly. Supported frameworks simplify the developer experience and help ensure
best practices are followed.




### React
For each operation, there is a wrapper hook that can be used to call the operation.

Here are all of the hooks that get generated:
```ts
import { useGetMyProfile, useCreateMyProfile, useGetMySubjects, useCreateMySubject, useUpdateMySubject, useDeleteMySubject, useCreateMyTopic, useGetMySubjectTopics, useUpdateMyTopic, useDeleteMyTopic } from '@smartstudy/dataconnect-client-generated/react';
// The types of these hooks are available in react/index.d.ts

const { data, isPending, isSuccess, isError, error } = useGetMyProfile(getMyProfileVars);

const { data, isPending, isSuccess, isError, error } = useCreateMyProfile(createMyProfileVars);

const { data, isPending, isSuccess, isError, error } = useGetMySubjects();

const { data, isPending, isSuccess, isError, error } = useCreateMySubject(createMySubjectVars);

const { data, isPending, isSuccess, isError, error } = useUpdateMySubject(updateMySubjectVars);

const { data, isPending, isSuccess, isError, error } = useDeleteMySubject(deleteMySubjectVars);

const { data, isPending, isSuccess, isError, error } = useCreateMyTopic(createMyTopicVars);

const { data, isPending, isSuccess, isError, error } = useGetMySubjectTopics(getMySubjectTopicsVars);

const { data, isPending, isSuccess, isError, error } = useUpdateMyTopic(updateMyTopicVars);

const { data, isPending, isSuccess, isError, error } = useDeleteMyTopic(deleteMyTopicVars);

```

Here's an example from a different generated SDK:

```ts
import { useListAllMovies } from '@dataconnect/generated/react';

function MyComponent() {
  const { isLoading, data, error } = useListAllMovies();
  if(isLoading) {
    return <div>Loading...</div>
  }
  if(error) {
    return <div> An Error Occurred: {error} </div>
  }
}

// App.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MyComponent from './my-component';

function App() {
  const queryClient = new QueryClient();
  return <QueryClientProvider client={queryClient}>
    <MyComponent />
  </QueryClientProvider>
}
```



## Advanced Usage
If a user is not using a supported framework, they can use the generated SDK directly.

Here's an example of how to use it with the first 5 operations:

```js
import { getMyProfile, createMyProfile, getMySubjects, createMySubject, updateMySubject, deleteMySubject, createMyTopic, getMySubjectTopics, updateMyTopic, deleteMyTopic } from '@smartstudy/dataconnect-client-generated';


// Operation GetMyProfile:  For variables, look at type GetMyProfileVars in ../index.d.ts
const { data } = await GetMyProfile(dataConnect, getMyProfileVars);

// Operation CreateMyProfile:  For variables, look at type CreateMyProfileVars in ../index.d.ts
const { data } = await CreateMyProfile(dataConnect, createMyProfileVars);

// Operation GetMySubjects: 
const { data } = await GetMySubjects(dataConnect);

// Operation CreateMySubject:  For variables, look at type CreateMySubjectVars in ../index.d.ts
const { data } = await CreateMySubject(dataConnect, createMySubjectVars);

// Operation UpdateMySubject:  For variables, look at type UpdateMySubjectVars in ../index.d.ts
const { data } = await UpdateMySubject(dataConnect, updateMySubjectVars);

// Operation DeleteMySubject:  For variables, look at type DeleteMySubjectVars in ../index.d.ts
const { data } = await DeleteMySubject(dataConnect, deleteMySubjectVars);

// Operation CreateMyTopic:  For variables, look at type CreateMyTopicVars in ../index.d.ts
const { data } = await CreateMyTopic(dataConnect, createMyTopicVars);

// Operation GetMySubjectTopics:  For variables, look at type GetMySubjectTopicsVars in ../index.d.ts
const { data } = await GetMySubjectTopics(dataConnect, getMySubjectTopicsVars);

// Operation UpdateMyTopic:  For variables, look at type UpdateMyTopicVars in ../index.d.ts
const { data } = await UpdateMyTopic(dataConnect, updateMyTopicVars);

// Operation DeleteMyTopic:  For variables, look at type DeleteMyTopicVars in ../index.d.ts
const { data } = await DeleteMyTopic(dataConnect, deleteMyTopicVars);


```